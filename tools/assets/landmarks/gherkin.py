"""30 St Mary Axe, in metres. Street datum 15.08 m OD at the west entrance.
Height 180 m to the lens. 41 floors, 18 structural diamonds around the drum.
Map w4959489 and parts w1365317067–72 give diameters 49.9, 51.9, 54.1,
55.6, 56.4 and 56.6 at the tops of the first six labelled sections.
The atria turn clockwise 5 degrees per storey. Radius above the 17th floor
is scaled off the floor joints in the building's published availability view,
checked against the view from Tower 42. The laser catches the tip at 195.2 OD
and almost nothing underneath. Twin cleaning rails at 150 and 152.5 m.
The west entrance looks 4 degrees south of west. Its six openings, the
5.2 m reflector lamps and the square's bollards were aligned to the May
2023 view from St Mary Axe (Mapillary, credited in the asset register).
"""
from lib import *

site=Site('gherkin','30 St Mary Axe',533302.1,181252.2,y=15.08,radius=54,replaces=['w4959489'])
G,W,A,D='glass-curtain','glass-window','aluminium','iron-black'
# Two storeys at a time, then the single crown lens.
Z=[0,8,16.3,24.6,32.9,41.2,49.5,57.8,66.1,74.4,82.7,91,99.3,
   107.6,115.9,124.2,132.5,140.8,149.1,157.4,165.7,173.5,179.4]
R=[24.0,24.95,25.65,26.29,26.83,27.31,27.67,28.04,28.28,28.30,
   28.06,27.64,27.05,26.29,25.29,24.04,22.49,20.51,18.16,15.24,11.70,7.30,2.45]
WEST=184

def xyz(a,r,z):
    t=radians(a)
    return np.array([r*cos(t),r*sin(t),z])

def vertex(i,j):
    return xyz(WEST-10+20*i-10*j,R[j],Z[j])

def band(k,mat,a,b,width,lift):
    n=unit((a+b)*[1,1,0])
    v=unit(np.cross(n,b-a))*width*.5
    p=a+n*lift
    q=b+n*lift
    k.quad(mat,p-v,q-v,q+v,p+v)

def field(k,j,i,a,b,c):
    # Each dark ribbon winds one bay at a time up to the cleaning rails.
    dark=i%3==1 or j>=18 or (j==17 and a[2]>b[2])
    # Leave the outer braces exposed across the two structural bays,
    # including the two triangles flanking the doors.
    up=a[2]==b[2]
    if k.lod<2 and ((j==0 and (i in (0,1) or (i==17 and up))) or
                    (j==1 and (i==1 or (i==0 and up)))):
        return
    if j==0 and up:
        k.quad('stone-granite',a-[0,0,4.9],b-[0,0,4.9],b,a)
    # At dusk a few occupied floors run right up to the atrium on each
    # side. Separate these from the recessed, much darker spiral glazing.
    base,tip,apex=(a,b,c) if up else (c,a,b)
    lit=j in (5,10,13,16) or (k.lod!=2 and j in (3,6,8,9,12,14,15,17))
    if lit and not dark:
        start=.56 if j in (3,8,10,13,14,16) else .065
        lo,hi=(start,start+.22) if up else (.78-start,1-start)
        left=lambda s:base+s*(apex-base)
        right=lambda s:tip+s*(apex-tip)
        with k.shade(.99):
            k.quad(G,base,tip,right(lo),left(lo))
            k.poly(W,[left(lo),right(lo),right(hi),left(hi)],win=-283-(i*23+j*13)%44)
            k.poly(G,[left(hi),right(hi),apex])
    else:
        with k.shade((.76 if j<18 else .94) if dark else .99):
            k.poly(W if dark else G,[a,b,c],win=-520-(i*31+j*19)%454)
    if k.lod==2:
        band(k,A,b,c,.23,.21)
        return
    # In the clear bays a pale folded brace can be seen behind the glass.
    n=unit(np.cross(b-a,c-a))
    if not dark:
        with k.tint('#accec7'), k.shade(.83):
            band(k,'iron-painted',b,c,.39,.085)
    # Horizontal transoms end at the raking edges of the individual triangles.
    for f in (0,.5):
        p=base+(apex-base)*f
        q=tip+(apex-tip)*f
        if f==0 and a[2]!=b[2]:continue
        band(k,D,p,q,.178 if f==0 else .126,k.pick(.062,.09,.16))
    if not k.lod:
        for s,t,u in ((a,b,c),(b,c,a),(c,a,b)):
            for f in (.25,.5,.75):
                p=s+(u-s)*f
                q=t+(u-t)*f
                if abs(p[2]-q[2])<.01 and f==.5:continue
                w=.071 if j<4 else .05
                v=unit(np.cross(n,q-p))*w*.5
                p=p+n*.039
                q=q+n*.039
                k.quad(D,p-v,q-v,q+v,p+v)
        k.tube(A,[b+n*.144,c+n*.144],.071 if j<17 else .092,n=4)
    else:
        band(k,A,b,c,.16,.16)


def envelope(k):
    for j in range(len(Z)-1):
        for i in range(18):
            a,b=vertex(i,j),vertex(i+1,j)
            c,d=vertex(i+1,j+1),vertex(i,j+1)
            field(k,j,i,a,b,c)
            field(k,j,i,d,a,c)
    k.lathe(G,[(2.46,179.39),(1.44,179.84),(0,180)],n=18,turn=WEST-10)
    if k.lod<2:
        for h in [150,152.5]:
            r=np.interp(h,Z,R)+.86
            for t in range(0,360,20):
                k.tube(D,[xyz(t,r-1.58,h),xyz(t,r,h)],.108,n=4)
            k.tube('steel',[xyz(i*5,r,h) for i in range(72)],.15,n=4,closed=True)

def cross_brace(k,a,b,width=.61,tie=False):
    drive=unit(b-a)
    across=unit(np.cross((0,-1,0),drive))
    out=np.cross(drive,across)
    def section(t):
        p=a+(b-a)*t
        w=width*(1-.2*abs(2*t-1))
        return [p+across*w-out*.39,p+out*.105,p-across*w-out*.39,p-out*1.03]
    cuts=[0,1] if k.lod or tie else [0,.235,.5,.765,1]
    for lo,hi in zip(cuts,cuts[1:]):
        k.loft(D if tie else 'paint',[section(lo),section(hi)],angle=12)
    if not k.lod and not tie:
        for t in cuts[1:-1]:
            for a1,a2 in zip(section(t)[:2],section(t)[1:3]):
                rise=.024*out
                k.quad('steel',a1+rise-drive*.012,a2+rise-drive*.012,
                       a2+rise+drive*.012,a1+rise+drive*.012)

def entrance(k):
    p=lambda j,t:xyz(t-90,R[j],Z[j])
    for s in (-1,1):
        for end in (0,2):
            a=p(end,10*s)
            for angle in (0,20*s):
                with k.tint('#f2f1e9'):cross_brace(k,a,p(1,angle))
        cross_brace(k,p(1,0),p(1,20*s),.43,True)
    outline=[(-8.22,-21.27),(0,-16.72),(8.22,-21.27)]
    k.prism(D,outline+[(12.85,-19.66),(12.85,-10),(-12.85,-10),(-12.85,-19.66)],(-4.9,16.45))
    for s in (-1,1):
        tip=p(1,20*s)
        inner=p(0,30*s)
        # Return the glass to the adjacent foot. The exposed arris
        # continues right down to the paving at the outside of the lobby.
        sill=p(0,10*s)
        with k.shade(.53):
            tri=[sill,inner,tip]
            k.poly(G,[(x*.915,y*.915,z) for x,y,z in (tri if s==1 else tri[::-1])])
        k.tube(A,[inner,tip],.111,n=6)
        k.tube(D,[inner+[0,0,-3.5],inner],.105,n=6)
        x=8.22*s
        end=(s*12.66,-19.97)
        with k.on(*(((x,-21.27),end) if s==1 else (end,(x,-21.27)))):
            span=hypot(12.66-8.22,21.27-19.97)
            k.box(D,(0,span),(-.17,.22),(-4.9,13.12))
            for j in range(4):
                x=j*span/4
                k.box(G,(x+.052,x+span/4-.052),(-.27,-.15),(.12,5.46))
                k.box(G,(x+.052,x+span/4-.052),(-.27,-.15),(6.3,11.8))
            for z in (2.84,3.87):
                k.box(D,(0,span),(-.31,0),(z-.043,z+.043))
            k.box('paint',(0,span),(-.55,.05),(5.41,5.55))
    for index,(left,right) in enumerate(zip(outline[:2],outline[1:3])):
        with k.on(left,right):
            span=np.linalg.norm(np.subtract(right,left))
            if not k.lod:
                threshold(k,span-2.83 if index==0 else 2.83)
                for x in np.linspace(1,span-1,5):
                    for h in (5.37,9.97,14.16):
                        for offset in (-.19,.19):
                            k.lathe('clock-face',[(0,h),(.075,h),(.075,h+.15)],x=x+offset,y=-.53,n=8)
                for x in [2.2,span-2.2]:
                    k.flood(x,-.55,5.25,(x,-2.4,0),4220,1750)
            for low,high in ((.09,5.53),(6.26,10.13),(10.84,14.32)):
                k.poly('glass-shop' if low<1 else W,[(0,-.14,low),(span,-.14,low),
                       (span,-.14,high),(0,-.14,high)],win=-290)
                for x in np.linspace(0,span,8):
                    k.box(D,(x-.048,x+.048),(-.236,-.04),(low,high),skip='back')
                for h in ([.13,2.84,3.87,high] if low<1 else [low,high]):
                    k.box(D,(0,span),(-.208,-.093),(h-.043,h+.043),skip='back')
                k.box(D,(0,span),(-.84,.1),(high,high+.71))
                k.box('paint',(0,span),(-.82,0),(high-.09,high+.03))
    k.floor(G,[p(2,t)[:2] for t in range(-10,350,20)],z=16.25,down=True)
    if not k.lod:
        for x in np.arange(-4.2,4.3,1.4):
            k.box(D,(x-.073,x+.073),(-25.2,-14),(16.03,16.27))
        for y in np.arange(-24.7,-16,1.4):
            k.box(D,(-5,5),(y-.067,y+.067),(16.05,16.27))
    k.lathe(D,[(14,-4.9),(14,16.25)],n=36)



def threshold(k,x):
    # Stainless-framed revolving doors, glass shoulders, rubber entrance mat.
    with k.at(x,-.31,.097):
        k.box(D,(-2.1,2.1),(-1.6,.17),(0,.038),skip='bottom')
        for s in (-1,1):
            for j in range(2):
                a=s*(1.37+.11*j)
                k.box(A,(a-.031,a+.031),(-.19,.16),(0,2.68))
        k.box(A,(-1.52,1.52),(-.2,.09),(2.59,2.73))
        k.lathe('steel',[(0,2.56),(1.36,2.56),(1.36,2.7),(0,2.7)],n=32)
        k.lathe('steel',[(0,.02),(1.36,.02),(1.36,.087),(0,.087)],n=32)
        for t in (-174,-50):
            k.lathe(G,[(1.31,.08),(1.31,2.57)],arc=(t,t+44),n=6)
            for a in [t,t+22,t+44]:
                p=xyz(a,1.317,.04)
                k.tube(A,[p,p+(0,0,2.57)],.035,n=6)
        k.tube(A,[(0,0,.04),(0,0,2.68)],.056,n=8)
        for a in range(-118,0,90):
            with k.at(yaw=a+90):
                k.box(G,(-.014,.014),(-1.29,0),(.08,2.62))
                k.box(A,(-.037,.037),(-1.304,-1.247),(.08,2.62))
                k.box(A,(-.066,.066),(-1.28,0),(1.04,1.086))

def shoe(k,x):
    # The bifurcated white legs sit in diamond sockets with handrails and
    # recessed white spots along each side. The high point faces the lobby.
    with k.at(x,-23.65,.09):
        bottom=[(-1.39,.17),(0,-.35),(1.39,.17),(0,1.65)]
        k.prism('steel',bottom,(-.12,.093),skip='bottom')
        k.loft(D,[[(a,b,.09) for a,b in bottom],[(a*.43,b*.31+.62,.49) for a,b in bottom]])
        for s in (-1,1):
            for y in (-1.08,1.03):
                k.tube('steel',[(s*1.51,y,0),(s*1.51,y,.89)],.024,n=8)
            k.tube('steel',[(s*1.51,-1.45,.89),(s*1.51,1.32,.89)],.033,n=8)
            for j in range(4):
                with k.at(s*1.64,j*.83-1.32):
                    k.lathe(D,[(.104,-.04),(.104,.043),(.063,.08),(0,.08)],n=10)
                    k.lathe('clock-face',[(.057,.074),(.057,.086),(0,.1)],n=10)
            k.flood(s*1.59,-1.22,.14,(s*1.71,-.59,3.4),4800,1320)

def forecourt(k):
    # At the edge of the square the granite seats, bollards and folded
    # reflectors follow the kerb of St Mary Axe, oblique to the entrance.
    with k.at(-36.52,-5.68,yaw=-104):
        for x in (0,-9.45,-23.8):
            k.box('stone-granite',(x-2.91,x+2.91),(-.015,.91),(-2.04,.52),bevel=.034,skip='bottom')
            if not k.lod:
                for dx in (-1.5,0,1.5):
                    k.box('steel',(x+dx-.01,x+dx+.01),(-.036,.916),(-.04,.533),skip='bottom')
            with k.at(x,-.34):
                k.lathe('steel',[(.113,-2.1),(.113,.2),(.074,.43),(.071,4.47),(.093,4.6)],n=k.pick(12,6,4))
                k.lathe('steel',[(.071,4.52),(.096,5.16),(.46,5.23),(.424,5.255),(0,5.27)],n=k.pick(20,8,4))
                k.lathe('clock-face',[(.078,4.62),(.426,5.14),(.423,5.2)],n=k.pick(20,8,4))
                if not k.lod:
                    for t in range(0,360,90):
                        k.tube(A,[xyz(t,.105,4.53),xyz(t,.46,5.19)],.028,n=5)
                    k.flood(0,-.1,4.54,(0,-1,.09),3450,2500)
        for x in (3.71,5.06,6.41,7.76,9.11):
            with k.at(x,.41):
                k.lathe('steel',[(.19,-2.2),(.19,.635),(.174,.66),(0,.67)],n=k.pick(16,8,4))


def plaza(k):
    material='stone-granite'
    k.prism(material,[xyz(a,25.5,0)[:2] for a in range(0,360,k.pick(4,6,10))],(-4.9,.09))
    # Bury Court falls towards the service ramp. Return the edge of the
    # square as a retaining wall down to the bottom of the cut.
    if not k.lod:
        for t in range(12,97,4):
            a,b=xyz(t,25.57,0),xyz(t+4,25.57,0)
            with k.on(a[:2],b[:2]):
                w=np.linalg.norm(b-a)
                k.box(material,(0,w-.042),(-.082,.24),(-4.9,-.24),skip='bottom back')
                k.box('stone-dark',(0,w),(-.11,.14),(-.23,-.09))
                k.box('paving',(0,w),(-.12,.27),(-.09,.112))
                k.tube(A,[(0,0,.1),(0,0,1.17)],.043,n=6)
                if t==96:k.tube(A,[(w,0,.1),(w,0,1.17)],.043,n=6)
                for h in (.41,.78,1.17):
                    k.tube('steel',[(0,0,h),(w,0,h)],.045 if h>1 else .029,n=6)
    if k.lod==2:return
    # A granite sill follows the edges of the polygon under the glazing.
    for i in range(2,17):
        a,b=vertex(i,0),vertex(i+1,0)
        with k.on(a[:2],b[:2]):
            span=np.linalg.norm(b-a)
            k.box(material,(0,span),(-.35,.19),(-4.9,.215),skip='back bottom')
            k.box('steel',(0,span),(-.33,.11),(.21,.29),skip='back bottom')
    with k.at(yaw=WEST+90):
        if not k.lod:
            for x in (-4.17,4.17):
                shoe(k,x)
                k.flood(x,-25.85,.26,(x,-24.3,5.4),4800,1750)
                k.flood(x,-24.1,7.56,(x,-27.4,.1),4900,4200)
                k.flood(x,-24.1,8.68,(x,-23.1,14),4870,2300)
        k.box('paving',(-9.3,9.3),(-29,-21.99),(-2,.117),skip='back bottom')
    forecourt(k)


def build(k):
    if k.lod<2:
        with k.label('entrance'), k.at(yaw=WEST+90):entrance(k)
    with k.label('diagrid'):envelope(k)
    with k.label('plaza'):plaza(k)

export(site,build,'The six light wells turn five degrees per floor. '
       '[exempt laser: The survey returns ground for more than 95% of this glass building. '
       'Its crown returns 195.2 m OD. Height and waist follow the published section and the mapped building parts.]')
