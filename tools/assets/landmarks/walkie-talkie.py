"""20 Fenchurch Street. Metres from the north entrance, 16.85 OD.
Architectural height 160 m, 37 storeys. Plan turned 8.2 degrees clockwise.
OSM w201247295 and parts w949000149–356 give the two-storey sections
below, measured to the cladding edges. 3.85 m storeys. Largest width
58.69 at 111.65 m, largest depth 68.62 at the rim. Roof falls from
160 in the north to 142.45 at the southern corners. Laser peak +159.5.
The arched canopy w949000157 projects 3.45 m, 27 m across, at 6.50.
Glass door sets, canopy rods and bollards from the Fenchurch Street and
Sky Garden approaches (Mapillary 2015 and 2023, see credits).
"""
from lib import *

site=Site('walkie-talkie','20 Fenchurch Street',533089,180888,y=16.85,
          radius=70,replaces=['w201247295'])
G,W,A,D,F='glass-curtain','glass-window','aluminium','iron-black','steel'
# height, half width at mid-side, southern and northern corner offsets
SECTIONS=np.array([
    [0,21.8,19.9,23.7],[19.25,23.34,20.43,24.93],[34.65,24.58,20.96,25.87],
    [50.05,25.83,21.68,26.85],[65.45,27.08,22.78,27.85],[80.85,28.21,24.28,28.8],
    [96.25,29.02,26.25,29.69],[111.65,29.35,28.67,30.54],[119.35,29.24,30.03,31],
    [127.05,28.93,31.5,31.46],[134.75,28.37,33.06,31.96],[142.45,27.52,34.36,32.56],
    [150.15,26.00,34.36,33.4],[156.3,24.40,34.36,34.26],[160,23.3,34.36,34.26]])
BAYS=32
TOP=134.75

def pt(x,y,z):
    # Quadratic bowing, opposite in sign on the short and long faces.
    w,s,n=[np.interp(z,SECTIONS[:,0],v) for v in SECTIONS.T[1:]]
    return np.array([x*(w-2.74*y*y),
                     (n-s+(n+s)*y)/2-y*(1-x*x)*(.99+max(z-135,0)*.032),z])

def crown(x,y):
    h=np.interp(y,[-1,-.82,-.55,-.34,0,.28,.55,.8,1],
                [145.65,149.4,153.6,156.25,158.75,159.66,159.96,160,160])
    return pt(x,y,h-3.58*x*x)

def offices(k,face,wall,out):
    # An occupied suite reads as a short, cool strip, with a dark spandrel below.
    cols=k.pick(32,12,6)
    ts=np.linspace(-1,1,cols+1)
    storeys=k.pick(range(3,36),range(3,36,2),[3,9,15,21,25,29,33,35])
    for i,j in zip(storeys,storeys[1:]):
        lo,hi=i*3.85,j*3.85
        active=i in (5,9,15,17,25,29,33) or (face%2 and i in (7,13,19,21,27,31))
        def row(h):return [wall(t,h) for t in ts]
        sill=hi-2.55 if active else lo
        if active:
            with k.shade(.62 if face==0 else .95):
                k.grid(G if face%2 else W,[row(lo),row(sill)])
            low,high=row(sill),row(hi)
            for a in range(cols):
                lit=(a/cols+.37*i+.23*face)%1<(.54 if face%2 else .38)
                k.poly(W,[low[a],low[a+1],high[a+1],high[a]],win=-270-(i*17+a*11)%58 if lit else -511-(i*23+a*17)%459)
        else:
            with k.shade(.63 if face==0 else .96):
                k.grid(G if face%2 else W,[row(lo),row(hi)])
        if face==0 and k.lod:
            k.grid(F,[[p+out*.25 for p in row(h)] for h in (hi-.75,hi-.22)])
        if k.lod<2:
            for dz in ([.14,.88,1.62,2.36,3.10] if face==0 and k.lod==0 else [.15]):
                rise=lo+dz
                offset=out*(.23 if face==0 else .065)
                k.grid(F if face==0 and dz!=.14 else D,[[p+offset for p in row(h)] for h in (rise,rise+(.21 if dz==.14 else .122))])
                if face==0 and not k.lod:
                    k.grid(F,[[p+out*s for p in row(rise+.03)] for s in (-.02,.24)])
                    k.grid(F,[[p+out*s for p in row(rise+.106)] for s in (-.02,.24)],flip=True)

def rim(k,pts,width,depth,out,across):
    # Folded return, including the narrow face that catches the light edge on.
    w=across*width*.5
    if k.lod:
        k.grid('paint',[[p-w+out*depth,p+w+out*depth] for p in pts])
    else:
        k.grid('paint',[[p-w-out*.06,p-w+out*depth,p+w+out*depth,p+w-out*.06]
                       for p in pts],angle=14)

def skin(k):
    n=k.pick(32,12,6)
    levels=k.pick(list(np.arange(11.55,TOP+.1,7.7)),
                  list(np.arange(11.55,TOP+.1,15.4)),[11.55,34.65,65.45,88.55,111.65,127.05,TOP])
    for face in range(4):
        u,v=[(1,-1),(1,1),(-1,1),(-1,-1)][face]
        out=np.array([u,0,0]) if face%2 else np.array([0,v,0])
        across=np.array([0,v,0]) if face%2 else np.array([u,0,0])
        def xy(t):return (t*u,v) if face%2==0 else (u,t*v)
        def wall(t,z):return pt(*xy(t),z)
        top=lambda t:crown(*xy(t))
        ts=np.linspace(-1,1,n+1)
        offices(k,face,wall,out)
        with k.shade(.93):
            k.grid(W,[[wall(t,TOP) for t in ts],[top(t) for t in ts]])
        with k.tint('#f8f6ef'),k.shade(.97):
            rim(k,[top(t)-[0,0,.86] for t in ts],1.88,.32,out,np.array([0,0,-1]))
            for sign in (-1,1):
                t=sign*(.972 if face%2==0 else .979)
                rim(k,[wall(t,z) for z in levels]+[top(t)],1.43,.44,out,across)
            if face%2:
                for t in np.linspace(-1,1,BAYS+1)[1:-1]:
                    pts=[wall(t,z) for z in levels]+[top(t)]
                    rim(k,pts,k.pick(.34,.46,.57),.47,out,across)
            else:
                # The restaurant truss and the deep white arch rise above
                # the brise-soleil on the Thames elevation.
                beam=TOP+(1.3 if face==0 else 4.1)
                k.grid(A,[[wall(t,TOP)+(top(t)-wall(t,TOP))*((h-TOP)/(top(t)[2]-TOP))+
                          out*.352 for t in ts] for h in (beam,beam+.52)])
                if k.lod<2:
                    with k.shade(.86):
                        k.grid('glass-shop',[[wall(t,h)+out*.084 for t in ts[2:-2]] for h in (TOP+.16,TOP+.47)])
                    def pane(t,f):return wall(t,TOP)+(top(t)-wall(t,TOP))*f
                    for i in range(16):
                        a,b=i/8-1,(i+1)/8-1
                        k.tube(F,[pane(a,.12)+out*.22,pane((a+b)/2,.77)+out*.22,
                                  pane(b,.12)+out*.22],.081,n=4)
                    for depth in (1.28,2.23):
                        k.grid(F,[[top(t)-[0,0,depth+d]+out*.3 for t in ts] for d in (.16,0)])
                for t in np.linspace(-1,1,k.pick(33,17,9))[1:-1]:
                    rim(k,[wall(t,TOP),top(t)],.17,.18,out,across)
                    if not k.lod:
                        k.grid(F,[[wall(t,z)+out*.09+across*d for d in (-.045,.045)] for z in levels])
            for z in [TOP,TOP-1.18] if face%2==0 else [TOP]:
                k.grid(A if face%2==0 else D,[[wall(t,h)+out*.29 for t in ts] for h in (z-.39,z+.12)])
    k.grid(W,[[crown(x,y) for x in np.linspace(-1,1,n+1)] for y in np.linspace(-1,1,n+1)])
    if k.lod<2:
        for y in np.linspace(-1,1,k.pick(33,17,9))[1:-1]:
            k.grid(A,[[crown(x,y)+[0,d,.17] for x in np.linspace(-1,1,n+1)] for d in (-.15,.15)])
        for x in np.linspace(-.9,.9,9):
            k.grid(F,[[crown(x,y)+[d,0,.09] for d in (-.055,.055)] for y in np.linspace(-1,1,n+1)])

def door(k,x):
    # Rounded revolving drum with steel crown, jambs and four leaves.
    with k.at(x,-.08):
        k.lathe(F,[(1.39,3.03),(1.39,3.35),(0,3.35)],n=24)
        k.lathe('clock-face',[(1.395,3.105),(1.395,3.14)],n=24)
        k.lathe(D,[(1.4,3.01),(1.4,3.09)],n=24)
        k.lathe(A,[(.089,-3.2),(.089,3.05)],n=8)
        for turn in (0,180):
            with k.at(yaw=turn):
                k.lathe(W,[(1.32,-3.2),(1.32,3.03)],n=8,arc=(-54,54))
                for a in (-54,0,54):
                    with k.at(yaw=a):
                        k.box(F,(1.27,1.36),(-.042,.042),(-3.2,3.05))
                for a in (17,107):
                    with k.at(yaw=a):
                        k.box(W,(.08,1.28),(-.023,.023),(-3.2,3.04))
                        k.box(A,(.06,1.30),(-.05,.05),(.94,1.04))

def lobby(k,north):
    y=-23.24 if north else -19.11
    with k.at(y=y):
        for i in range(24):
            x=(i-12)*1.55
            k.box(F,(x-.05,x+.05),(-.13,.11),(-2,11.5),skip='back')
            if not k.lod:
                k.box(A,(x-.017,x+.017),(-.156,-.119),(-.62,11.5))
            for j,(a,b) in enumerate(((-3.2,3.22),(3.27,6.28),(8.55,11.5))):
                mat='glass-shop' if i%7 in (1,2,3) and j==1 else W if j==0 else G
                k.plate(mat,[(x,a),(x+1.55,a),(x+1.55,b),(x,b)],y=-.04)
        for z in (.22,3.24,6.32,8.57,11.5):
            k.box(F,(-18.8,18.8),(-.15,.15),(z-.045,z+.045))
        k.box(D,(-18.8,18.8),(-.21,.17),(6.36,8.54))
        for z in np.linspace(6.49,8.42,k.pick(19,7,3)):
            k.box(A,(-18.82,18.82),(-.37,-.18),(z,z+.043),skip='back')
        for x in (-9.3,-3.1,3.1,9.3):
            if k.lod:
                k.lathe(F,[(1.4,3.01),(1.4,3.3)],x,0,n=10)
                k.lathe(W,[(1.32,-1),(1.32,3.04)],x,0,n=10)
            else:door(k,x)
        if north:
            canopy=[(x,-3.77-.34*(x/13.5)**2) for x in np.linspace(-13.5,13.5,17)]
            k.prism(A,canopy+[(13.5,.43),(-13.5,.43)],(6.34,6.5),skip='')
            k.tube(F,[(x,y,6.42) for x,y in canopy],.118,n=6)
            if not k.lod:
                for x in np.linspace(-12.5,12.5,8):
                    k.lathe(F,[(.18,6.29),(.18,6.38)],x,-2.85,n=8)
                    k.lathe('clock-face',[(0,6.27),(.146,6.27),(.146,6.3)],x,-2.85,n=8)
            for x,y in canopy[::2]:
                k.tube(F,[(x,y,6.4),(x,-.3,8.78)],.04,n=5)
                k.box(A,(x-.058,x+.058),(y,.12),(6.23,6.34))
            if not k.lod:
                for x in np.arange(-22,22.1,1.68):
                    if abs(x)<2.8:continue
                    k.lathe(F,[(.134,-2.9),(.134,1.01),(.126,1.044),(0,1.05)],x,-11.2,n=12)
                    k.lathe(D,[(.14,.88),(.14,.94)],x,-11.2,n=12)
        if not k.lod:
            for x in (-9.3,-3.1,3.1,9.3):
                k.box('clock-face',(x-1.1,x+1.1),(-.19,-.11),(3.59,3.637))
            for x in np.arange(-17.05,17.1,1.55):
                k.tube(F,[(x,-.11,3.34),(x,-.26,6.33)],.033,n=5)
            k.box('stone-granite',(-18.61,18.61),(-.189,.01),(-.66,.083))
        for x in (-9,9):
            k.flood(x,-2,5.98,[x,0,.35],k=3700,lumens=2600)

def base(k):
    xs=np.linspace(-1,1,k.pick(32,12,6))
    rim=([pt(x,-1,11.55) for x in xs[:-1]]+[pt(1,y,11.55) for y in xs[:-1]]+
         [pt(-x,1,11.55) for x in xs[:-1]]+[pt(-1,-y,11.55) for y in xs[:-1]])
    plan=[(p[0],p[1]) for p in rim]
    k.prism(D,plan,(11.18,11.55),skip='top')
    k.box(W,(-18.6,18.6),(-19.11,23.24),(-4,11.31))
    k.box('stone-granite',(-18.73,18.73),(-19.14,23.27),(-4,.11))
    if k.lod<2:
        lobby(k,False)
        with k.at(yaw=180):lobby(k,True)
    else:
        k.box(A,(-13.5,13.5),(22,27.2),(6.3,6.51))
    for side in (-1,1):
        with k.at(yaw=side*90):
            for x in np.linspace(-17,17,7)+side*2.1:
                with k.tint('#e9ebe6'):
                    k.lathe('paint',[(.71,-4),(.71,11.26)],x,-19.66,n=k.pick(20,10,6))
                if not k.lod:
                    k.lathe(F,[(.76,-1),(.76,.31),(.71,.37)],x,-19.66,n=18)
            if k.lod==2:continue
            for i in range(27):
                x=(i-13.5)*1.55+side*2.1
                k.box(F,(x-.045,x+.045),(-18.78,-18.48),(-2,11.21))
                if not k.lod:
                    k.box(G,(x+.045,x+1.50),(-18.66,-18.59),(-3.2,11.19))
            for z in (.09,3.22,6.48,8.5):
                k.box(F,(-21.13+side*2.1,21.13+side*2.1),(-18.74,-18.41),(z,z+.09))

def build(k):
    with k.at(x=-.35,yaw=-8.2):
        with k.label('Swept office floors'):skin(k)
        with k.label('Lobbies'):base(k)

export(site,build,'The Walkie-Talkie with the Sky Garden, 160 m. [exempt laser: returns through the glazed crown give 133.5 m median, but the rim reaches 159.5 m and the surveyed roof parts 159.98 m.]')
