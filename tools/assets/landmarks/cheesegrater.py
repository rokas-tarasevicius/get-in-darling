"""122 Leadenhall Street. Architectural height 224.5 m, 48 floors, open
seven-storey plaza, three separate lift banks (RSHP project description).
The 1.8 degree plan and widths are taken from w309413981, w309413982,
w309415707 and w309415710. South wall 48.6 m wide, leaning 37.2 m north
between +28.5 and +224.5. The north service wall is 8.1 m deep. Outside
that, the 42.9 m lift enclosure steps from 28.5 to 25.6 m north of centre
at +65 and +130, and ends at +196. Undersides +20.5, 24.5 and 28.5 m
from w717955963–65. Vertical datum 14.95 m OD at Undershaft, rising to
16.5 m on Leadenhall Street. Laser peak +223.9, almost no returns on the rake.
Raking steel at the western entrance from the 2016 Leadenhall Street
view. See credits. Escalator graphics and vent wraps are omitted.
"""
from lib import *

site=Site('cheesegrater','The Leadenhall Building',533168,181183,y=14.95,
          radius=58,replaces=['w309413981'])
G,W,A,D,F='glass-curtain','glass-window','aluminium','iron-black','steel'
YELLOW='#f3bb1f'
NAVY='#536473'
TOP=224.5
BASE=28.5
HALF=24.3

def south(z):
    return -29.34+(z-BASE)*37.22/(TOP-BASE)

def frame(k):
    # The primary tube has seven tiers of six storeys. The three chevrons
    # across its inclined wall turn at each of the pinned connections.
    for j in range(7):
        lo=BASE+j*28
        hi=lo+28
        corners=[(-HALF,south(lo),lo),(HALF,south(lo),lo),
                 (HALF,south(hi),hi),(-HALF,south(hi),hi)]
        with k.shade(.99):
            k.curtain(corners,32,6,metal=F,transom=(.12,.127),spandrel=.31,solid=D)
        for side in (-1,1):
            x=side*HALF
            points=[(x,south(lo),lo),(x,16,lo),(x,16,hi),(x,south(hi),hi)]
            with k.shade(.81):
                k.curtain(points if side==1 else [points[i] for i in (1,0,3,2)],
                          max(6,round((16-south(lo))/1.5)),6,metal=F,transom=(.12,.127),spandrel=.4,solid=D)
        for z in ([lo,hi] if j==6 else [lo]):
            k.box(D,(-24.65,24.65),(south(z)-.36,south(z)+.58),(z-.48,z+.36))
            for side in (-1,1):
                x=24.27*side
                k.box(F,(x-.32,x+.32),(south(z)-.19,16.24),(z-.43,z+.32))
        with k.tint(NAVY):
            for i in range(3):
                a=-HALF+i*16.2
                b=a+16.2
                L,H=(lo,hi) if j%2==0 else (hi,lo)
                k.tube('iron-painted',[(x,south(z)-.23,z) for x,z in [(a,L),(a+8.1,H),(b,L)]],
                       k.pick(.43,.48,.56),n=4,caps=False,angle=5)
            for side in (-1,1):
                x=side*(HALF+.24)
                for a,b in ((lo,hi),(hi,lo)):
                    k.tube('iron-painted',[(x,south(a),a),(x,14.8,b)],.41,n=4,angle=5)
                k.tube(F,[(x,south(lo),lo),(x,south(hi),hi)],.54,n=4)
                k.box(D,(x-.33,x+.33),(14.69,15.62),(lo,hi))
    k.box(F,(-HALF,HALF),(7.76,16.04),(TOP-.42,TOP),skip='left right')
    k.box(D,(-HALF,HALF),(7.76,16),(-4.8,BASE))
    shaft(k,W,(-HALF,HALF),(15.76,16.03),(BASE-.12,TOP-.4),skip='left right top bottom')
    k.box(F,(-HALF,HALF),(-29.34,15.88),(28.08,28.5))

def shaft(k,mat,x,y,z,skip=''):
    # Split the tall uprights to sample the shadow of each landing.
    steps=1 if k.lod else ceil((z[1]-z[0])/24)
    levels=np.linspace(*z,steps+1)
    for i,(a,b) in enumerate(zip(levels,levels[1:])):
        hidden=skip+(' top' if i<steps-1 else '')+(' bottom' if i else '')
        k.box(mat,x,y,(a,b),skip=hidden)

def core(k):
    shaft(k,F,(-8.08,8.08),(15.7,19.64),(-4.8,195.8))
    shaft(k,W,(-21.4,21.4),(19.31,25.59),(4.17,196))
    k.box(W,(-20.6,20.6),(19.31,25.29),(-4.8,4.24))
    # External lifts step back at the termination of each bank. The yellow
    # rails visible through the projecting cars run right down to the lobby.
    for bank,(a,b,h) in enumerate([(-21.4,-5.4,130),(-5.4,5.4,65),(5.4,21.4,196)]):
        shaft(k,G,(a,b),(25.52,28.47),(4.26,h),skip='front')
        if k.lod==0:
            for u in np.linspace(a+.69,b-.68,round((b-a)/1.36)):
                k.box(F,(u-.042,u+.042),(25.13,25.42),(-4.8,4.31))
            for u in np.arange(a+1.28,b,2.68):
                k.lathe(D,[(.48,4.02),(.48,4.38)],u,26.94,n=10)
                k.lathe('clock-face',[(0,3.979),(.36,3.979),(.36,4.05)],u,26.94,n=10)
                if not k.lod:
                    with k.tint(YELLOW):
                        k.box('iron-painted',(u-1.23,u-1.04),(25.27,28.86),(3.96,4.4))
        count=round((b-a)/2.68)
        step=(b-a)/count
        for i in range(count):
            x=a+(i+.5)*step
            with k.tint(YELLOW):
                shaft(k,'iron-painted',(x-.096,x+.096),(28.36,28.72),(4.15,h))
            if k.lod==2:continue
            shaft(k,D,(x-step*.5-.062,x-step*.5+.062),(28.42,28.83),(4.15,h))
            if k.lod==0:
                for sign in (-1,1):
                    t=x+.83*sign
                    shaft(k,F,(t-.045,t+.045),(28.43,28.66),(4.15,h))
                at=6+(i*13+bank*7)%(h-16)
                with k.tint('#d4592c'):
                    k.box('iron-painted',(x-1.13,x+1.13),(28.53,28.98),(at,at+3.94),bevel=.09)
                k.box(G,(x-.95,x+.95),(28.9,29.01),(at+.33,at+3.46))
                with k.tint(YELLOW):
                    k.box('iron-painted',(x-1.12,x+1.12),(28.88,29.08),(at+.09,at+.31))
                for u in (-.75,.75):
                    k.box('glass-shop',(x+u-.17,x+u+.17),(28.95,29.02),(at+3.55,at+3.71))
        for z in np.arange(4.1,h, k.pick(4,8,16)):
            with k.tint('#de9c36'):
                k.box('iron-painted',(a,b),(28.39,28.75),(z,z+.18),skip='front')
        if not k.lod:
            k.flood((a+b)/2,27.2,3.8,[(a+b)/2,25.28,1.03],3700,1850)
        for z in [4.4,h-.62]:
            with k.tint(YELLOW):
                k.box('iron-painted',(a,b),(27.81,28.88),(z,z+.44))
        if not k.lod:
            for z in np.arange(16,h,16):
                k.box(D,(a,b),(28.46,28.85),(z,z+.4))
            for z in np.arange(h+1,195,4):
                k.box(A,(a,b),(25.38,25.77),(z,z+.25))
    for side in (-1,1):
        x=side*21.4
        if k.lod<2:
            for z in np.arange(4,195,4):
                k.box(A,(x-.14,x+.14),(19.23,25.83),(z,z+.24))
                if not k.lod:
                    with k.tint(YELLOW):
                        k.box('iron-painted',(x-.19,x+.19),(19.18,19.68),(z,z+3.88))
            for y in (19.44,22.28,25.43):
                shaft(k,D,(x-.11,x+.11),(y-.16,y+.16),(4.16,196))
        # The recessed braced spine stands behind the lift shafts.
        x=side*23.9
        for j in range(8):
            a=j*28.06
            b=a+28.06
            k.box(D,(x-.22,x+.22),(16.13,16.57),(a if j else -4.8,b))
            if k.lod<2:
                for z in np.linspace(a+.2,b-.76,k.pick(27,7,3)):
                    k.box(F,tuple(sorted((x,x-side*14.5))),(16.01,16.19),(z,z+.13),skip='front')
                k.tube(A,[(x,16.72,a),(x-side*12.65,16.72,(a+b)/2),(x,16.72,b)],.316,n=4)
                k.box(F,tuple(sorted((x,x-side*15.5))),(15.88,16.64),(a if j else -4.8,a+.46))
        shaft(k,F,(x-.54,x+.54),(15.9,16.96),(-4.8,TOP))
        if not k.lod:
            for z in np.arange(8,222,4):
                k.tube(F,[(x,16.08,z),(x-side*15.5,16.08,z)],.11,n=4)

def escalator(k,x,start,end,direction):
    # Two flights to the raised lobby. Treads are horizontal, balustrades
    # follow the incline and flatten into the top and bottom landings.
    def shoed(mat,left,right,lower,upper):
        wall=[(start,1.22+lower),(end,4.18+lower),(end,4.18+upper),(start,1.22+upper)]
        with k.at(x=x,yaw=90):
            k.extrude(mat,wall,(-right,-left),skip='')
    shoed(F,-1.66,1.66,-.85,.03)
    for j in range(2):
        c=x+(j-.5)*1.58
        for i in range(19):
            y=start+i*(end-start)/19
            z=1.22+(i+1)*2.96/19
            k.box(D,(c-.62,c+.62),(y,y+(end-start)/19),(z-.24,z),skip='back left right bottom')
            k.box(A,(c-.62,c+.62),(y-.01,y+.058),(z-.045,z+.013),skip='back left right bottom')
    for u in (-1.54,0,1.54):
        shoed(W,u-.064,u+.064,.014,1.1)
        k.tube(D,[(x+u,start-1.1,1.23),(x+u,start-1.1,2.07),(x+u,start-.9,2.3),
                  (x+u,start,2.33),(x+u,end,5.32),(x+u,end+.9,5.32),(x+u,end+.9,4.2)],.084,n=6)
        k.tube(A,[(x+u,start,1.68),(x+u,end,4.64)],.046,n=5)
    k.box(F,(x-1.7,x+1.7),(start-1.45,start+.1),(-3.72,1.248))
    k.box(F,(x-1.7,x+1.7),(end-.14,end+1.2),(-2.79,4.18))
    if not k.lod:
        with k.tint('#edb826' if direction>0 else '#434549'):
            for j in range(6):
                k.box('iron-painted',(x-.84,x+.84),(start+.38+j*.8,start+.98+j*.8),(-3.72,1.37))
        k.flood(x,start-.6,10.7,[x,start+2.8,1],3650,3900)

def plaza(k):
    k.box(F,(-20.37,20.37),(-.35,8),(3.89,4.22))
    k.box(G,(-20.37,20.37),(-.35,8),(4.14,20.54))
    k.box(G,(-20.37,20.37),(-17.4,8),(20.5,24.53))
    k.box(G,(-20.37,20.37),(-25.24,8),(24.5,28.5))
    k.box(W,(-20.37,20.37),(-.28,8),(-4.8,4.04))
    for side in (-1,1):
        x=side*23.44
        with k.tint('#a0a2a2'):
            k.tube('paint',[(x,-28.7,-4.8),(x,-29.53,BASE)],.68,n=k.pick(12,8,6))
            k.lathe('paint',[(.88,-4.8),(.88,BASE)],x,5.3,n=k.pick(18,10,6))
        if k.lod<2:
            k.lathe(F,[(1.16,-3),(1.16,2.06),(.8,2.39)],x,-28.87,n=14)
            for z in (5.8,12.4,18.94,25.4):
                k.lathe(F,[(.72,z),(.72,z+.14)],x,-28.82-.024*z,n=14)
    if k.lod==2:
        k.box(F,(-24.4,24.4),(-36.4,-.5),(11.84,12.22))
        return
    for z,front in [(4.21,-.35),(20.5,-17.4),(24.5,-25.24),(28.1,-29.12)]:
        k.box(F,(-20.55,20.55),(front-.22,front+.43),(z-.23,z+.22))
        if z<5:continue
        for j in range(17):
            x=-20+j*2.5
            k.box(F,(x-.11,x+.11),(front,front+8.2),(z-.29,z+.04))
        for j in range(3):
            y=front+1+j*2.74
            k.box(D,(-20.37,20.37),(y-.06,y+.06),(z-.19,z+.09))
            for x in range(-18,19,4):
                k.lathe('clock-face',[(0,z-.24),(.1,z-.24),(.1,z-.17)],x,y,n=6)
    for z,h,y in [(0,20.5,-.35),(20.5,24.5,-17.4),(24.5,28.1,-25.24)]:
        for x in np.linspace(-20.36,20.36,29):
            k.box(F,(x-.047,x+.047),(y-.13,y+.05),(z if z else -3.5,h))
        for t in np.arange(z+1.8,h,2.05):
            k.box(F,(-20.37,20.37),(y-.16,y+.1),(t,t+.074))
    # Clear canopy cantilevers over the forecourt. Model the steel grid and
    # its hanger rods, leaving sight lines up into the void between them.
    for x in np.linspace(-24.3,24.3,17):
        k.box(F,(x-.08,x+.08),(-36.35,-.1),(11.67,12.13))
        k.tube(F,[(x,-34.9,12.02),(x,-24.8,24.48)],.066,n=5)
    for y in np.linspace(-36.33,-.23,17):
        k.box(A,(-24.43,24.43),(y-.078,y+.078),(11.92,12.26))
        if not k.lod:
            for t in (-.53,.53):
                if y+t< -36.3 or y+t>-.16:continue
                k.box(F,(-24.35,24.35),(y+t-.023,y+t+.023),(12.11,12.18))
    for a,b,y,z in [(-20.27,20.27,-.56,4.25),(-20.27,20.27,-17.56,20.82)]:
        for i in range(14):
            x=a+i*(b-a)/14
            if i%5 not in (0,1,2):continue
            k.plate('glass-shop',[(x,z),(x+2.72,z),(x+2.72,z+2.23),(x,z+2.23)],y=y)
    for x in (-17,17):
        k.box(F,(x-.21,x+.21),(-32,-.34),(11.36,11.91))
    k.box(A,(-16.9,16.9),(-5.9,-.33),(3.84,4.17))
    for x in (-10.2,10.2):
        escalator(k,x,-13.35,-5.55,x)
        for s in (-1,1):
            a=x+s*2.44
            k.lathe(F,[(.19,-3.85),(.19,4.12)],a,-5.16,n=8)
        k.box(W,(x-2.3,x+2.3),(-1.09,-.39),(4.15,7.81))
        for u in (-2.28,-1.18,0,1.18,2.28):
            k.box(A,(x+u-.046,x+u+.046),(-1.27,-1.01),(4.14,7.82))
        k.box('glass-shop',(x-2.31,x+2.31),(-1.19,-.31),(7.59,7.91))
    for a,b in ((-16.9,-11.9),(-8.5,8.5),(11.9,16.9)):
        k.box(W,(a,b),(-5.94,-5.85),(4.15,5.24))
        k.box(A,(a,b),(-5.98,-5.79),(5.22,5.31))
        for x in np.linspace(a,b,round((b-a)/1.3)+1):
            k.box(A,(x-.041,x+.041),(-6.01,-5.81),(4.11,5.27))
    for y in (3.12,6.32):
        for x in (-17,-9,0,9,17):
            k.lathe(A,[(.43,-4.6),(.43,20.51)],x,y,n=10)

def detail(k):
    # A shallow pitched apron takes the entrance down to Undershaft.
    sections=[(-35.7,1.64),(-29,1.49),(-18,1.25),(-12,1.11),(-6,.86),(0,.47)]
    for (a,h),(b,t) in zip(sections,sections[1:]):
        k.quad('paving',(-19,a,h),(19,a,h),(19,b,t),(-19,b,t))
        for x in (-19,19):
            ring=[(x,a,-4.7),(x,b,-4.7),(x,b,t),(x,a,h)]
            k.quad('stone-granite',*(ring if x>0 else ring[::-1]))
    k.box('stone-granite',(-19,19),(-35.78,-35.66),(-4.7,1.64))
    k.box('stone-granite',(-19,19),(-.06,.01),(-4.7,.46))
    for x in (-23.44,23.44):
        k.tube(F,[(x,-28.85,1.72),(x,-12.54,28.24)],.78,n=k.pick(14,8,5))
        k.tube(F,[(x,5.3,.48),(x,-12.54,28.24)],.78,n=k.pick(14,8,5))
    for x in (-8.1,8.1):
        k.tube(F,[(x,-29.07,28.5),(x*1.98,-29.33,1.26)],.57,n=k.pick(14,8,5))
        k.tube(F,[(x*3,-29.45,28.5),(x*1.98,-29.33,1.26)],.57,n=k.pick(14,8,5))
        k.lathe(F,[(.85,-4),(.85,2.36),(.61,2.69)],x*1.98,-29.33,n=k.pick(14,8,6))
    if k.lod<2:
        for x in (-10.2,9.8):
            k.box(D,(x-1.28,x+1.28),(9.1,12.4),(TOP-.27,TOP+.57))
            k.tube(F,[(x-4,10.9,TOP+.72),(x+2,10.9,TOP+.73)],.161,n=5)
            k.tube(A,[(x-3.8,10.91,TOP+.73),(x,10.9,TOP+1.13),(x+.58,10.9,TOP+.21)],.081,n=4)
    for j in range(7):
        lo=BASE+j*28
        for i in range(6):
            z=lo+i*28/6
            if k.lod==2 and i not in (1,4):continue
            if k.lod and i not in (1,3,4):continue
            if i==0 or (j*27+i)%4==0:continue
            # Occupied floors show as pale horizontal strips behind the steel.
            for u in range(1 if k.lod==2 else 3):
                if (j*5+i*3+u*7)%11>3:continue
                a=-23.7+u*15.8+(i+j+u)%3*1.52
                b=a+(13.1 if not k.lod else 11.6)
                k.poly(W,[(x,south(h)-k.pick(.035,.08,.19),h)
                          for x,h in ((a,z+1.44),(b,z+1.44),(b,z+3.6),(a,z+3.6))],
                       win=-269-(j*31+i*13+u*11)%57)
        if k.lod==2:continue
        for x in np.linspace(-24.3,24.3,7):
            k.box(A,(x-.39,x+.39),(south(lo)-.46,south(lo)+.18),(lo-.51,lo+.46))
            if k.lod:continue
            for dx in (-.21,.21):
                for dz in (-.26,.26):
                    k.tube(D,[(x+dx,south(lo)-.58,lo+dz),(x+dx,south(lo)-.44,lo+dz)],.083,n=6)
        if k.lod==0:
            for x in (-8.1,8.1):
                k.tube(F,[(x,south(z)-.19,z) for z in (lo,lo+28)],.15,n=4)
            for x in (-1,1):
                for z in np.arange(lo+.4,lo+27.9,4.65):
                    k.tube(A,[(x*24.72,15.22,z),(x*24.72,7.71,z+4.6)],.14,n=4)
    if k.lod==2:return
    # Recessed blue-grey plant vents with rolled metal rims. These are
    # the bare metal versions in the side passage, before seasonal wraps.
    for side in (-1,1):
        for j in range(2):
            x=side*(12.62+2.1*j)
            y=-22.6+j*.68
            with k.at(x,y,yaw=side*18):
                with k.tint('#475a69'):
                    k.lathe('iron-painted',[(.61,-3.2),(.61,1.6),(.56,2.2)],n=14)
                    k.tube('iron-painted',[(0,.1,1.82),(0,-.49,3.94)],.77,n=14)
                ring=arch(1.34,2.87,'round',.67,10,0,1.91)
                k.extrude(D,ring,(-1.05,-.61),skip='')
                k.tube(F,[(x,-1.07,z) for x,z in ring],.068,n=7,closed=True)
                if not k.lod:
                    for z in np.arange(2.06,4.67,.098):
                        w=sqrt(max(0,.42-max(0,z-4.1)**2))
                        k.box(F,(-w,w),(-1.114,-1.048),(z,z+.016))
                    for x in np.arange(-.51,.6,.16):
                        k.box(F,(x-.012,x+.012),(-1.109,-1.075),(1.99,4.51))
        if not k.lod:
            for i in range(5):
                y=-30.8+3.77*i
                k.box('stone-granite',tuple(sorted((side*17.8,side*19.02))),(y,y+2.9),(-4.18,1.83))
                k.box('grass',tuple(sorted((side*17.9,side*18.94))),(y+.15,y+2.75),(1.78,1.91))
            for i in range(6):
                x=side*(1.2+i*2.23)
                k.lathe('clock-face',[(0,11.72),(.079,11.72),(.079,11.83)],x,-29.4,n=8)
                k.lathe(F,[(.128,11.76),(.128,12.14)],x,-29.4,n=8)
        for x in (3.2,7.3,11.4,15.5):
            k.lathe(F,[(.112,-2.3),(.112,2.65),(.102,2.68),(0,2.68)],side*x,-37.31,n=10)
        if not k.lod:
            for j in range(6):
                y=-33.6+j*5.25
                x=side*12.2
                k.box(D,(x-.62,x+.62),(y-.14,y+.14),(11.55,11.92))
                k.box('clock-face',(x-.58,x+.58),(y-.1,y+.1),(11.51,11.59))
            for z in (13.7,17.7,23.6):
                k.lathe(A,[(.713,z),(.713,z+.12)],side*23.44,-28.8-z*.025,n=12)
            for y in (-32,-23,-13):
                k.flood(side*14,y,11.4,[side*15,y-1,1.45],4170,4850)

def build(k):
    with k.at(x=-.35,yaw=1.8):
        with k.label('Inclined tube'):frame(k)
        with k.label('North core'):core(k)
        with k.label('Leadenhall plaza'):plaza(k)
        with k.label('Vents, joints and columns'):detail(k)

export(site,build,'The seven tiers of the Leadenhall Building. [exempt laser: the median return through the glass is the street, the crest measures 223.9 m against the 224.5 m published height.]')
