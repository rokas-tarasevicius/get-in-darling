"""Palace Theatre, Cambridge Circus. OSGB w149173471 and laser, June street views.
Plan 50.8 m along the 32.5° auditorium axis. 20.8 m across the bowed front,
2.0 m from centre to ends. Shaftesbury Avenue range 19.7 m, north aisle
14.8 m, fly tower 24.9 m with 27.5 m ventilation ridge. Scaled on the frontal
view from Cambridge Circus: canopy 3.3, loggia floor 16.1, cornice 19.6,
gable 24.4, domed corner pavilions 25.1 m. Temporary scaffold omitted.
"""
from lib import *

site=Site('palace-theatre','Palace Theatre',529874.5,181010.5,replaces=['w149173471'],radius=55)
B,T,S,I,G='brick-red','terracotta','stone-bath','iron-black','glass-window'
BASE=-1.9
# West to east along Shaftesbury Avenue, then the three chords of the hollow front.
A=(-24.43,-16)
C=(14.32,-9.35)
D=(25.58,-6.02)
E=(23.92,.0)
F=(23.92,8.07)
H=(26.02,14.76)
J=(-20.35,14.76)
RING=[A,C,D,E,F,H,J]


def drum(k,x,y):
    with k.at(x,y):
        k.lathe(B,[(1.51,4.21),(1.51,22.48)],n=8,angle=20)
        k.lathe(T,[(.15,3.78),(1.65,4.84),(1.65,5.43),(1.52,5.55)],n=8)
        k.lathe(T,[(1.66,22.4),(1.53,23),(1.29,23.86),(.78,24.53),(.25,24.72),(.01,25.02)],n=8)
        if k.lod==2: return
        ceramic(k)
        for z in (6.46,9.34,11,14.44,15.93,18.86,19.64,21.63,22.49):
            k.lathe(S if z in (6.46,9.34,11,21.63) else T,
                    [(1.455,z),(1.65,z+.12),(1.65,z+.25),(1.46,z+.29)],n=8)
        for a in (0,90,180,270):
            with k.at(yaw=a), k.at(y=-1.396):
                k.plate(G,circle(.324,12,0,20.93),y=-.063,win=755)
                if not k.lod:
                    k.trim(S,circle(.34,16,0,20.93),[(0,.055),(0,.18),(.11,.19),(.14,-.04)],closed=True)
        k.lathe(T,[(.31,24.58),(.34,24.94),(.15,25.18),(.02,25.33)],n=8)


def gable(k):
    with k.at(23.92,4.03,yaw=90):
        tri=[(-7.78,19.4),(7.78,19.4),(0,24.55)]
        k.extrude(B,tri,(-.04,7.53),skip='')
        k.trim(T,tri[1:]+tri[:1],[(0,.1),(0,.27),(.23,.29),(.24,-.28)])
        k.plate(G,circle(1.04,20,0,21.51),y=-.203,win=930)
        if not k.lod:
            for t in (-.45,0,.45):
                h=sqrt(1.04**2-t**2)
                k.box(I,(t-.022,t+.022),(-.264,-.19),(21.51-h,21.51+h))
                k.box(I,(-h,h),(-.297,-.19),(21.48+t,21.54+t))
            for z in (20.02,21.01,21.99,23):
                w=(24.55-z)*2.85
                k.box(S,(-w/2,w/2),(-.091,.023),(z,z+.09))
            k.railing(I,[(-7.9,-.31),(7.9,-.31)],19.63,.79,spacing=.213,bar=.024)
            for x in (-2.18,2.18):
                with k.at(x,-.12):
                    k.lathe(T,[(.41,19.47),(.24,19.86),(.26,20.18),(.17,20.49)],n=8)
                    k.ball(S,.183,z=20.59,n=8)
        if k.lod<2:
            k.trim(S,circle(1.06,28,0,21.51),[(0,.19),(0,.36),(.19,.39),(.23,-.09)],closed=True)
            k.lathe(T,[(.39,23.62),(.39,24.49),(.22,24.91),(.05,25.61)],n=8)
            k.tube(I,[(0,0,24.88),(0,0,26.68)],.046,n=6)


def shell(k):
    k.prism(B,RING,(BASE,14.75))
    k.prism(B,[A,C,D,(20,-3.52),(-22.6,-3.52)],(14.6,19.68))
    k.prism(B,[(13,-8.2),D,E,F,H,(13,14.76)],(14.47,19.57))
    k.prism('lead',[(8,-4),(21,-5),(21,13.36),(8,13.36)],(14.4,18.73))
    k.prism('slate',[(-9,-3.61),(11,-3.61),(11,12.22),(-9,12.22)],(14.56,16.47))
    k.prism(B,[(-19.68,-4.9),(-8.09,-4.9),(-8.09,14.7),(-19.68,14.7)],(14.54,24.8))
    k.box('lead',(-18.16,-9.83),(-1.47,11.95),(24.74,25.42))
    k.box('slate',(-15.68,-11.55),(1.28,8.69),(25.3,27.5))
    k.prism(B,[(-24.19,-14),(-16.3,-12),(-16.3,12.48),(-20.48,12.48)],(14.62,17.15))
    for p in [(24.62,-5.1),(25.04,13.78),(15.29,-8.28)]:
        drum(k,*p)
    gable(k)


def windows(k,num,pitch,z,h,width,rounded=True):
    for i in k.bays(num,pitch,-num*pitch/2):
        shape=arch(width,h,n=k.pick(5,2,1),z=z) if rounded and k.lod<2 else rect(width,h,0,z)
        k.plate(G,shape,y=-k.pick(.066,.085,.182),win=k.random.randint(1,997))
        if k.lod: continue
        k.trim(S,shape[1:]+shape[:1],[(0,.066),(0,.21),(.108,.23),(.126,-.03)])
        if h>1.7:
            k.box(T,(-width*.52,width*.52),(-.24,-.042),(z+h*.5,z+h*.5+.117))
        if width>1.05:
            k.box(I,(-.028,.028),(-.14,-.036),(z,z+h))


def front(k,width,centre):
    k.box(S,(-width/2,width/2),(-.135,.14),(BASE,3.46))
    if centre:
        for x in (-3,-1,1,3):
            with k.at(x=x):
                windows(k,1,2,6.38,1.99,1.38)
                windows(k,2,.787,8.55,1.22,.62)
                windows(k,2,.787,11.12,2.36,.62)
        for x in (-3.07,3.07):
            with k.at(x=x): windows(k,1,1,16.18,2.04,.89)
        windows(k,3,1,16.18,2.04,.84)
    else:
        for z,h in [(6.48,3.34),(11.06,2.49)]: windows(k,4,.87,z,h,.67)
        windows(k,3,1.025,16.13,2.08,.85)
    if k.lod<2:
        for z,h,d in [(5.39,.92,.39),(10.26,.54,.19),(14.04,.99,.19),(15.63,.42,.46),(18.73,.68,.33)]:
            k.box(T,(-width*.5,width*.5),(-d,.01),(z,z+h))
    k.flood(0,-2.21,3.5,(0,.1,12.7),3000,7100)
    k.flood(0,-1.46,16.9,(0,0,21.37),3220,1190)


def course(k,w,z,d=.16,h=.12,mat=T):
    k.box(mat,(-w/2,w/2),(-d,.034),(z,z+h))


def gallery(k,w):
    if k.lod==2:
        for z in (5.39,15.65): course(k,w,z,.42,.48)
        return
    for z,d in [(5.29,.48),(6.27,.46),(10.14,.28),(10.84,.28),(14,.28),(15.54,.49),(16.03,.44),(18.66,.29),(19.36,.42)]:
        course(k,w,z,d,.137,S if z<14 else T)
    if k.lod: return
    for z in (4.42,7.34,8.46,9.71,11.94,13.27):
        course(k,w,z,.05,.105,S)
    for j in k.bays(round(w/.8),w/round(w/.8),-w/2):
        k.box(S,(.324,.428),(-.438,-.32),(5.5,6.32))
        k.plate(T,circle(.218,10,0,5.86),y=-.418)
        k.trim(S,circle(.236,12,0,5.86),[(0,.39),(0,.445),(.056,.45),(.064,.37)],closed=True)
        k.box(S,(-.038,.038),(-.29,-.163),(10.19,10.92))
        with k.soot(.46):
            k.plate(T,arch(.42,.51,z=10.28,n=3),y=-.212)
        for x in (-.22,.22):
            k.box(T,(x-.089,x+.089),(-.42,-.13),(15.35,15.64))
            k.box(S,(x-.039,x+.039),(-.38,-.29),(16.09,16.62))
    k.box(S,(-w/2,w/2),(-.403,-.24),(16.56,16.66))
    for x in (-w*.5,w*.5):
        with k.at(x=x):
            k.lathe(B,[(.562,5.34),(.562,20.97)],n=8)
            for z in (6.35,10.72,14.06,15.8,18.83,19.36,20.39):
                k.lathe(T,[(.54,z),(.67,z+.129),(.66,z+.25),(.49,z+.31)],n=8)
            k.lathe(T,[(.57,20.92),(.35,21.5),(.04,21.78)],n=8)


def side(k,w,i):
    if i==5:
        for j in k.bays(6,w/6,-w/2):
            for z in (5.14,10.1): windows(k,2,.82,z,2.87,.67,False)
            if not k.lod:
                for x in (-.9,.9):
                    k.box(S,(x-.099,x+.099),(-.21,.03),(3.25,14.65))
                k.plate(G,circle(.41,16,0,4.04),y=-.096,win=832)
    elif i==6:
        for x in (-6,2,10):
            with k.at(x=x):
                for z,h in [(4.68,2.4),(10.38,3.4)]: windows(k,2,.93,z,h,.72,False)
        with k.at(x=-11):
            k.box(I,(-1.47,1.47),(-.22,.1),(.03,6.3))
            if not k.lod:
                k.trim(S,arch(3.11,9.6,n=9)[1:]+[(-1.555,0)],[(0,.13),(0,.38),(.22,.4),(.27,-.11)])
                for z in np.arange(.54,6.25,.11):
                    k.box('lead',(-1.38,1.38),(-.24,-.19),(z,z+.019))
    elif i==0:
        for j in k.bays(4,4.21,-w/2+1.04):
            for z,h in [(5.31,2.44),(10.55,2.22),(15.31,2.08)]:
                windows(k,3,.89,z,h,.74,False)
        for j in k.bays(4,4.55,w/2-18.9):
            for z,h in [(6.23,3.23),(11,2.3)]:
                for x in (-.94,.94):
                    with k.at(x=x): windows(k,2,.8,z,h,.62)
            windows(k,3,.867,16.1,1.93,.72)
    else:
        windows(k,2,.93,5.79,3.12,.75)
        windows(k,2,.93,10.92,3.21,.75)
        windows(k,3,.94,16.21,1.96,.76)
    if k.lod==2: return
    for z in (3.84,8.41,11.85,13.81):
        course(k,w,z,.051,.126,S)
    if i in (0,1):
        for z in (5.86,9.68,13.94,15.56,18.76,19.5):
            course(k,w,z,.256,.174)
        if not k.lod:
            k.entablature(T,[(-w/2,0),(w/2,0)],14.64,.951,.36,closed=False)
    else:
        course(k,w,14.44,.243,.22)


def valance(k,w,d):
    k.box(I,(-w/2,w/2),(-d,.092),(3.09,3.31))
    if k.lod==2: return
    k.box(I,(-w/2,w/2),(-d-.08,-d+.14),(2.95,3.43))
    if k.lod: return
    for z in (3,3.34):
        k.box('gilt',(-w/2,w/2),(-d-.11,-d),(z,z+.032))
    n=round(w/.39)
    for i in k.bays(n,w/n,-w/2):
        k.ball('clock-face',.049,0,-d-.106,3.19,n=6)
    for i in k.bays(round(w/2.6),w/round(w/2.6),-w/2):
        k.tube(I,[(0,-d+.29,3.22),(0,-.02,4.82)],.031,n=5)
        k.tube(I,[(0,-d+.1,3.08),(0,-.01,3.08)],.048,n=6)


def entry(k):
    with k.tint('#7c1922'):
        for j in k.bays(4,1.86,-3.72):
            k.box('paint',(-.875,.875),(-(.28 if k.lod else .208),.04),(-.39,2.99))
            if k.lod:
                k.plate('glass-shop',rect(1.52,1.44,0,.91),y=-.403)
                continue
            for x in (-.44,.44):
                k.box('gilt',(x-.356,x+.356),(-.241,-.193),(.76,2.41))
                k.box('glass-shop',(x-.308,x+.308),(-.268,-.231),(.83,2.33))
                for z in (.26,.51):
                    k.box('paint',(x-.32,x+.32),(-.251,-.177),(z,z+.19))
                k.box('gilt',(x-.221,x+.221),(-.314,-.185),(.981,1.04))
    k.box('stone-dark',(-3.71,3.71),(-.62,-.09),(-.39,.018))
    k.box(I,(-4.85,4.85),(-2.78,.028),(3.11,3.54))
    for x in (-4.54,-1.84,1.84,4.54):
        k.lathe(I,[(.14,-.38),(.14,.34),(.085,.47),(.077,2.8),(.19,3.16)],x,-2.62,n=k.pick(10,6,4))
    k.extrude(I,arch(6,2.14,rise=1.45,z=3.24,n=7),(-2.74,-2.36),skip='')
    if k.lod<2:
        with k.shade(1):
            k.text('gilt','Harry Potter',0,3.95,.61,.061,-2.75)
            k.text('clock-face','AND THE CURSED CHILD',0,3.37,.169,.046,-2.811)
        k.trim('gilt',arch(6,2.14,rise=1.45,z=3.24,n=8)[2:],[(0,2.69),(0,2.84),(.079,2.86),(.08,2.48)])
    k.flood(0,-2.52,2.84,(0,0,1.5),2560,880)


def notice(k,x,w=1.3):
    with k.at(x=x):
        k.box(I,(-w*.5,w*.5),(-.27,-.054),(.59,2.53))
        if k.lod: return
        k.box('gilt',(-w*.47,w*.47),(-.295,-.259),(.65,2.47))
        with k.tint('#212332'):
            k.box('paint',(-w*.45,w*.45),(-.315,-.278),(.71,2.42))
        with k.shade(.9):
            k.text('gilt','PALACE',0,2.1,.136,.024,-.329)
            k.plate('gilt',circle(.249,16,0,1.56),y=-.335)
            for j in range(3):
                width=w*(.34-j*.069)
                k.box(S,(-width,width),(-.348,-.3),(.93+.083*j,.963+.083*j))


def street_level(k,w,i):
    if i in (0,1,5):
        k.box(S,(-w/2,w/2),(-.163,.05),(BASE,3.19))
    if k.lod<2: course(k,w,-1.48,k.pick(.191,.218,.31),1.653,I)
    if i in (2,4):
        notice(k,0)
        notice(k,1.84 if i==2 else -1.84)
    elif i==1:
        for x in (-3.17,0,3.17): notice(k,x,1.65)
        if not k.lod:
            k.box('stucco',(-1.02,1.02),(-.141,.01),(4.041,4.49))
            k.text(I,'SHAFTESBURY',0,4.289,.135,.021,-.16)
            k.text(I,'AVENUE W1',0,4.114,.115,.021,-.16)
    elif i in (0,5):
        n=10 if i==0 else 11
        for j in k.bays(n,w/n,-w/2):
            if j%3==0:
                notice(k,0,1.42)
                continue
            with k.tint('#441e1d' if i==0 else '#1e2829'):
                k.box('paint',(-1.08,1.08),(-.308,-.11),(-.34,2.94))
            if k.lod: continue
            for x in (-.527,.527):
                k.box(I,(x-.46,x+.46),(-.346,-.268),(.45,2.27))
                k.box('glass-shop',(x-.362,x+.362),(-.37,-.31),(1.3,2.16))
                k.box('gilt',(x-.38,x+.38),(-.403,-.26),(1.025,1.081))
            k.box(I,(-1.18,1.18),(-.378,-.28),(2.45,2.9))
            k.text('gilt','EXIT' if i==5 else 'PALACE',0,2.56,.174,.04,-.391)
            for x in (-1.23,1.23):
                k.column(T,2.89,.126,x,-.27,0,square=True)
        if i==0:
            for x in (-9.6,8.8):
                k.flood(x,-2.16,3.55,(x,0,11),2850,5800)
            with k.at(9,-.14):
                k.box(I,(-.18,.18),(-1.4,.23),(3.51,9.32))
                if not k.lod:
                    for sign in (-1,1):
                        with k.at(.187*sign,-.75,yaw=90*sign):
                            for j,l in enumerate('PALACE'):
                                k.text('clock-face',l,0,8.31-j*.83,.604,.049,-.019)
        for x in np.arange(-w/2+3,w/2,7):
            k.flood(x,-1.4,2.87,(x,.02,1.33),2810,480)


def crest(k):
    if k.lod: return
    for pos in (-4.04,4.04):
        with k.at(x=pos):
            n=10
            def rib(r):
                return [(r*cos(j*pi/n),3.31+r*sin(j*pi/n)) for j in range(n+1)]
            k.extrude(I,rib(1.12)+rib(1.046)[::-1],(-2.82,-2.73),skip='')
            for j in range(1,6):
                k.tube(I,[(0,-2.779,3.35),(1.093*cos(j*pi/6),-2.779,3.31+1.093*sin(j*pi/6))],.023,n=5)
    # Black iron fan, raked gold rays and the socket above the show board.
    for j in range(27):
        a=(j-13)*.049
        length=2.68-abs(j)*.051
        k.tube('gilt' if (j-1)%3==0 else I,[(0,-2.55,5.14),(sin(a)*length,-2.55,5.15+cos(a)*length)],.049,n=5)
    k.extrude(I,circle(.746,30,0,6.05),(-2.89,-2.46),skip='')
    k.trim('gilt',circle(.64,32,0,6.05),[(0,2.84),(0,2.933),(.072,2.93),(.073,2.7)],closed=True)
    for x in (-2.63,2.63):
        k.flood(x,-3.53,3.4,(0,-2.72,4.19),2810,210)


def corner(k,p,q,d):
    # Fill the triangular break in the awning at an outside turn.
    a=np.array(RING[p]); b=np.array(RING[q]); c=np.array(RING[(q+1)%len(RING)])
    out=lambda v: unit([v[1],-v[0]])
    u=out(b-a); v=out(c-b)
    edge=[b+u*d,b+unit(u+v)*d,b+v*d]
    k.prism(I,[b,*edge],(3.096,3.302),skip='')
    if k.lod==0:
        k.sweep(I,edge,[(0,0),(.04,0),(.04,.46),(-.12,.46),(-.12,0),(0,0)],2.957,closed=False)
        for a,c in zip(edge,edge[1:]):
            n=max(1,round(np.linalg.norm(a-c)/.4))
            for f in np.arange(n):
                x,y=a+(c-a)*(f+.5)/n
                k.ball('clock-face',.062,x,y,3.18,n=6)
    k.prism(S,[b-.32*(u+v),b-.11*u+.16*v,b+.108*(u+v),b+.16*u-.11*v],(BASE,3.2))


def ceramic(k):
    if k.lod: return
    for z in (5.33,5.7,6.46,7.96,9.66,11,12.61,13.93,16.77,18.53,20.24,21.74,22.45):
        k.lathe(S if z in (6.46,7.96,11,12.61,20.24,21.74) else T,
                [(1.486,z),(1.552,z+.026),(1.551,z+.114),(1.47,z+.153)],n=8)
    for j in range(8):
        with k.at(yaw=45*j), k.at(y=-1.401):
            k.trim(S,[(-.56,22.87),(0,23.55),(.56,22.87)],[(0,.05),(0,.171),(.089,.178),(.091,-.31)])
            for z in (14.93,19.29,23.061):
                k.plate(S,circle(.161,10,0,z),y=-.089)
                k.plate(T,circle(.092,8,0,z),y=-.116)
            if j==0:
                for z in (7.74,11.61,16.76):
                    k.plate(G,arch(.38,1.14,z=z,n=4),y=-.105,win=810)
                    k.trim(S,arch(.398,1.18,z=z,n=4),[(0,.091),(0,.188),(.09,.19),(.11,-.03)],closed=True)


def build(k):
    with k.at(yaw=32.5):
        with k.label('house'): shell(k)
        for j in (1,2,5): corner(k,j-1,j,1.67 if j==5 else 2.13)
        for i,w in k.edges(RING):
            with k.at(x=w/2):
                if i in (2,3,4):
                    with k.label('circus'): front(k,w,i==3)
                    gallery(k,w)
                    if i==3: entry(k); crest(k)
                else:
                    with k.label('street'): side(k,w,i)
                if i in (0,1,2,4,5):
                    with k.label('canopy'): valance(k,w,1.67 if i==5 else 2.13)
                    with k.label('doors'): street_level(k,w,i)


export(site,build,'Cambridge Circus, with the June 2026 show title in plain lettering.')
