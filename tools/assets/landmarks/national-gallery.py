"""The National Gallery, Trafalgar Square. Wilkins building and Sainsbury Wing
as seen in May 2026. OSGB origin on the portico, 13.21 m OD. Plan on axes
16.35 degrees north of east. OSM w4372002, w1387097847/8, w1145174506 and
individual mapped columns. The Portrait Gallery to the north is separate.

Main block 150.6 x 117.1 m, east face steps back 7.6 m after 16.5 m. Eight
front columns on a 2.71 m pitch, 0.94 m across, two more on the returns.
Portico 20.8 x 8.1, landing 2.5 m, plinth 3, top of order 13, cornice 15,
pediment 17.1. Side porches 12.36 x 3.3 m with a double intercolumniation
on axis. Cupolas 103.4 m apart on drums 3.6 m across, tops 23 m. Central
dome axis 6.39 m north, 9.54 m diameter, 26.6 m to lantern. Roof heights
from EA 1 m first returns. Daylight sheds at 16–21 m, central light over
the east rotunda at 26.1 m, vent tower at 31.2. Bay counts and levels
from square and fountain views.
"""
from lib import *

site = Site('national-gallery','The National Gallery',529991.1,180514.3,
            replaces=['w4372002','w1387097848','w1387097847'],radius=155)
P, D, M, L, G = 'stone-portland','stone-dark','iron-black','lead','glass-window'
LOW, SIDES = -3.4, (-1,1)
FRONT = [(-70.7,9.7),(-56.4,9.7),(-56.4,4.5),(-47,4.5),(-47,6.3),
         (-16.5,6.3),(-16.5,3.9),(16.5,3.9),(16.5,6.4),(47.1,6.4),
         (47.1,4.6),(56.4,4.6),(56.4,10.1),(71.1,10.1)]
RING = FRONT + [(71.1,26.5),(63.5,26.5),(63.5,68.1),(61.6,69.9),(8,69.9),
       (8,79.6),(-8.5,79.6),(-8.5,81.3),(-16.5,81.3),(-16.5,83),(-22.6,83),
       (-22.6,84.6),(-27.2,84.6),(-27.2,83),(-33.9,83),(-33.9,86.8),
       (-35,86.8),(-35,112.9),(-79.2,112.9),(-79.2,73.4),(-68.9,73.4),
       (-68.9,70.1),(-71.6,70.1),(-71.6,53.5),(-68,53.5),(-68,26),
       (-70.7,26)]
WING = [(-120.1,54.6),(-118.2,16),(-110.2,-11.2),(-92,-6.7),(-87,-2),
        (-82.8,6.5),(-78.5,10.8),(-78.8,53.6),(-79.8,57.1)]
COLS = [-9.37,-6.62,-3.96,-1.21,1.5,4.22,6.91,9.62]


def block(k,mat,w,a,b,z,h,x=0,bv=0,skip='bottom'):
    k.box(mat,(x-w/2,x+w/2),(a,b),(z,h),bevel=bv,skip=skip)


def rail(k,w,x,y,z):
    block(k,P,w,y-.26,y+.26,z,z+.24,x)
    block(k,P,w,y-.28,y+.28,z+.94,z+1.15,x,skip='')
    if k.lod:
        with k.shade(.60): block(k,P,w,y-.14,y+.14,z+.22,z+.96,x)
    else:
        n=round(w/.34)
        with k.piece() as p:
            k.lathe(P,[(.115,.2),(.115,.32),(.075,.42),(.12,.52),(.07,.78),(.115,.92),(.115,.96)],n=4,angle=84)
        k.stamp(p,[(x+(i+.5-n/2)*w/n,y,z) for i in range(n)])


def cornice(k,w,a,b):
    block(k,P,w,a,b,12.98,15,skip='')
    if k.lod==2: return
    k.entablature(P,rect(w,b-a,0,a),13,2,.56)
    for x in SIDES:
        block(k,P,1.12,a,a+.65,15,16.24,x*(w/2-.56),.02)
    rail(k,w-2.24,0,a+.28,15)


def belvedere(k):
    # Paired arches of the ventilation tower above the east gallery. The 1 m
    # survey picks up its four corner dies at 31.3 m, centre at 29.4 m.
    with k.at(46.2,51):
        block(k,P,5.82,-2.87,2.87,15,24.9)
        block(k,P,6.36,-3.18,3.18,24.79,25.42,skip='')
        if k.lod==2:
            with k.shade(.65): block(k,P,5.57,-2.78,2.78,25.39,29.32)
        else:
            for i,w in k.edges(rect(5.6,5.6,0,-2.8)):
                k.wall(P,rect(w,3.64,w/2,25.4),[Window(x,25.62,1.52,2.96,'round',fill=M,frame=None,
                       reveal=.72,surround=.142,hood=.12) for x in (1.77,3.83)])
        block(k,P,6.38,-3.19,3.19,28.91,29.48,skip='')
        for x in SIDES:
            for y in SIDES:
                block(k,P,.89,y*2.55-.44,y*2.55+.44,29.44,31.21,x*2.55)
                if k.lod<2: block(k,P,1.04,y*2.55-.52,y*2.55+.52,30.9,31.08,x*2.55,skip='')
            if k.lod<2:
                with k.at(y=x*2.56): rail(k,4.33,0,0,29.47)


def side_column(k):
    if k.lod:
        k.column(P,10,.47,order='corinthian')
        return
    # Narrow fillets pick up a second edge of light in the fluting.
    block(k,P,1.29,-.645,.645,0,.17,bv=.018)
    k.lathe(P,[(.62,.16),(.65,.22),(.57,.32),(.61,.4),(.47,.47)],n=16)
    a=np.arange(72)*pi/36
    r=np.where(np.arange(72)%3, .92, 1.)
    k.grid(P,[np.column_stack([q*r*np.cos(a),q*r*np.sin(a),np.full(72,z)])
              for z,q in [(.47,.47),(3.3,.47),(8.99,.397)]],closed=True,angle=19)
    k.lathe(P,[(.395,8.97),(.452,9.05),(.4,9.16),(.51,9.76),(.59,9.86)],n=16)
    with k.piece() as leaf:
        k.grid(P,[[(-w,-d,z),(0,-d-.035,z+.028),(w,-d,z)]
                for w,d,z in [(.05,.38,9.06),(.135,.465,9.34),(.11,.57,9.46),(.02,.66,9.4)]])
    k.stamp(leaf,[(0,0,.295*(i%2),22.5*i) for i in range(16)])
    block(k,P,1.23,-.615,.615,9.82,10.02,bv=.023,skip='')


def porches(k):
    with k.piece() as column: k.column(P,10,.47,order='corinthian',flutes=24)
    k.stamp(column,[(x,-3.59,3) for x in COLS]+[(x,-.39,3) for x in (-9.45,9.62)])
    block(k,P,20.8,-4.2,4,LOW,2.5)
    block(k,P,20.83,-4.23,-2.66,2.48,3,bv=.035)
    block(k,P,20.8,-4.2,4,12.98,15,skip='')
    tri=[(-10.4,14.97),(10.4,14.97),(0,17.09)]
    k.extrude(P,tri,(-3.86,4.1),skip='front bottom')
    if k.lod==2:
        k.plate(P,tri,y=-4.2)
    else:
        k.entablature(P,rect(20.8,8.1,0,-4.2),13,2,.62)
        k.pediment(P,20.8,2.09,15,.54,.40,y=-4.2,deep=.26)
        k.moulding(P,rect(20.8,8.1,0,-4.2),2.15,.33,.28,'string')
        k.moulding(P,rect(20.8,1.54,0,-4.2),2.8,.2,.15,'plinth')
        with k.shade(.9): k.text('gilt','T H E   N A T I O N A L   G A L L E R Y',0,13.74,.38,y=-4.24)
        for side in SIDES:
            with k.at(10.39*side,.61,mirror=side<0), k.at(yaw=90):
                k.steps(P,6.45,19,y=.06,z=2.49,rise=.17,going=.33)
                with k.at(-3.22,0,yaw=-90):
                    k.extrude(P,[(0,LOW),(6.25,LOW),(6.25,.31),(0,3.44)],(-.2,.22),skip='')
                    k.trim(P,[(0,3.44),(6.25,.31)],[(-.12,-.03),(-.12,.15),(.07,.15),(.07,-.04)],y=-.2)
                k.tube(M,[(-3.14,-6.08,.21),(-3.14,-6.08,.51),(-3.14,-.26,3.54),(-3.14,0,3.54)],.053,n=6)
            block(k,P,1.63,-2.66,.32,2.45,3,side*9.58)
            block(k,P,.55,-4.18,-2.37,LOW,3.31,side*10.25,.026)
            block(k,P,.73,-4.26,-2.34,3.23,3.38,side*10.25,.018,skip='')
        k.railing(M,[(-9.46,-3.78),(9.55,-3.78)],3,1.12,spacing=.18,spikes=False)
        for x in (-8.1,8.1):
            block(k,M,1.89,-3.82,-3.68,12.41,12.54,x,skip='')
            for dx in (-.71,.71): block(k,M,.037,-3.78,-3.73,12.5,13.01,x+dx,skip='top bottom')
            with k.tint('#d6c85b'): block(k,'paint',1.7,-3.79,-3.72,5.65,12.48,x,skip='')
    with k.piece() as outer: side_column(k)
    for side in SIDES:
        with k.at(31.88*side):
            k.stamp(outer,[(x,3.9,3) for x in (-5.31,-2.73,2.73,5.31)])
            for x in (-3.95,3.95): block(k,P,4.45,3.15,6.55,LOW,3,x,.025)
            cornice(k,12.36,3.15,6.65)
            if k.lod<2:
                block(k,P,5.2,3.03,3.75,14.98,16.55,bv=.035,skip='')
                block(k,P,5.51,2.93,3.81,16.52,16.67,bv=.015,skip='')


def dome(k):
    with k.at(.03,6.39):
        k.lathe(P,[(4.77,14.65),(4.77,19.91),(4.96,20.14),(4.96,20.35),(4.57,20.42)],n=k.pick(64,24,12))
        k.dome(L,4.72,4.49,z=20.34,ribs=16,rib=(.19,.128))
        if not k.lod:
            # Overlapping scalloped lead sheets in three files per segment.
            for row in range(9):
                a,b=row*.141+.044,row*.141+.187
                th=np.arange(145)*pi/72
                h=a-.041*np.sin(np.arange(145)*pi/3)**2
                k.grid(L,[np.column_stack([q*np.cos(v)*np.cos(th),q*np.cos(v)*np.sin(th),
                       20.34+np.full(145,(q-.23))*np.sin(v)]) for q,v in [(4.81,h),(4.74,b)]])
        k.lathe(P,[(1.01,24.57),(.97,24.87),(.64,25),(.64,26.32),(.79,26.46),(.62,26.55)],n=k.pick(24,12,8))
        if k.lod==2:
            k.lathe(L,[(.72,26.51),(0,27.19)],n=5)
        else: k.dome(L,.68,.62,z=26.51)
        if k.lod==2:
            with k.shade(.55):
                for a in (-90,-45,0,45,90):
                    with k.at(yaw=a): k.plate(D,rect(.86,2.41,0,16.9),y=-4.91)
        if k.lod<2:
            with k.piece() as light:
                ring=arch(.88,2.62,n=6,z=16.77)
                with k.shade(.6): k.plate(D,ring,y=-4.83)
                k.trim(P,ring,[(0,0),(0,.16),(.105,.16),(.14,-.08)],y=-4.83,closed=True)
                if not k.lod:
                    for x in np.arange(-.32,.36,.16):
                        block(k,P,.041,-4.92,-4.83,16.77,19.29-abs(x)*.5,x)
                    for z in np.arange(16.92,19.13,.21):
                        block(k,P,.84,-4.94,-4.84,z,z+.05)
            k.stamp(light,[(0,0,0,i*45) for i in range(8)])
            k.lathe(L,[(.1,27.05),(.12,27.19),(0,27.38)],n=8)
    for side in SIDES:
        with k.at(51.68*side,9.35):
            k.lathe(P,[(2,14.83),(2,16.44),(1.81,16.59),(1.81,20.21),(2,20.44),(2,20.78),(1.72,20.88)],n=8,angle=20)
            if k.lod==2:
                k.lathe(L,[(1.84,20.72),(1.54,21.74),(.25,22.63)],n=8)
            else: k.dome(L,1.85,1.87,z=20.72,ribs=8,rib=(.088,.065))
            k.lathe(P,[(.25,22.44),(.31,22.63),(.22,22.92),(0,23.25)],n=8)
            if k.lod==2:
                with k.shade(.5):
                    for a in (-90,-45,0,45,90):
                        with k.at(yaw=a): k.plate(D,rect(.74,3.32,0,16.71),y=-1.84)
            if k.lod<2:
                with k.piece() as panel:
                    with k.shade(.34): k.plate(D,rect(.78,3.38,0,16.69),y=-1.74)
                    if not k.lod:
                        for i in range(8):
                            for s in SIDES:
                                k.tube(P,[(s*.36,-1.81,16.73+i*.41),(-s*.36,-1.81,17.15+i*.41)],.043,n=4,caps=False)
                k.stamp(panel,[(0,0,0,i*45) for i in range(8)])


def pilaster(k,x,r=.45):
    if k.lod==2:
        block(k,P,r*2,-.38,.08,2.84,13,x)
        return
    with k.at(x):
        block(k,P,r*2,-.31,.08,3.32,12.28)
        for w,out,z,h in [(2.68,.5,2.98,3.17),(2.32,.43,3.16,3.38),
                          (2.11,.36,11.94,12.1),(2.36,.43,12.42,12.77),(2.84,.51,12.76,13.04)]:
            block(k,P,w*r,-out,.05,z,h,bv=.018,skip='back')
        if not k.lod:
            for u in np.linspace(-r*.86,r*.86,5):
                k.extrude(P,[(u-.05,12.02),(u+.05,12.02),(u+.116,12.51),(u,12.65),(u-.116,12.51)],(-.49,-.27),bevel=.016)


def facade(k,i,w):
    # Three sash lights in each flat between the porches. Blind upper lights
    # below the skylit rooms. The paired piers mark the change of depth.
    obs=[]
    def bay(x,open_top=False,door=False,basement=False):
        obs.append(Window(x,2.99 if not door else 2.5,1.28 if not door else 2.02,2.69 if not door else 4.27,
                       bars=(3,5) if not door else (2,2),frame=P if not door else M,
                       reveal=.28 if not door else .55,surround=.148,proud=.115,sill=.13))
        obs.append(Window(x,8.08,1.07,2.39,reveal=.245,fill=G if open_top else P,frame=P if open_top else None,
                          bars=(2,4),surround=.142,sooty=1 if open_top else .69))
        if basement and k.lod<2: obs.append(Window(x,-1.35,.96,2.27,reveal=.21,frame=P,bars=(2,3)))
    if i==6:
        for x in (1.64,4.8,28.2,31.36): bay(x)
        for x in (9.9,16.5,23.1): bay(x,False,True)
        for x in (.54,5.81,27.19,32.46): pilaster(k,x)
    elif i in (4,8):
        for x in (1.5,4.53,7.62,w-7.62,w-4.53,w-1.5): bay(x)
        for x in (11.2,w-11.2): bay(x,True)
        obs.append(Window(w/2,8.08,1.06,2.39,fill=P,frame=None,surround=.14,sooty=.68))
        obs.append(Window(w/2,-1.34,3,6.89,fill=M,reveal=.81,bars=(3,4),surround=.22,frame='stone-dark'))
        for x in (11.2,w-11.2): obs.append(Window(x,-1.39,1.44,2.92,reveal=.3,frame=P,bars=(2,4)))
    elif i in (2,10):
        bay(w/2,True)
        for x in (.79,2.38,w-2.38,w-.79): pilaster(k,x)
    elif i in (0,12,13,40):
        with k.at(w/2,mirror=i in (0,40)):
            for dx in (w/2-4,w/2-1): pilaster(k,dx)
        for x in (1.53,4.52,7.55,w-2.53): bay(w-x if i in (0,40) else x,False,False,True)
    elif i in (1,11):
        bay(w/2,True)
        for x in (.65,w-.65): pilaster(k,x)
    elif w>5 and k.lod<2:
        for j in range(round(w/3.75)):
            x=(j+.5)*w/round(w/3.75)
            for z in (3.2,8.6):
                if k.lod: k.plate(G,rect(1.42,2.45,x,z),y=-.08)
                else: obs.append(Window(x,z,1.42,2.45,bars=(2,3),frame=P,reveal=.27))
    k.wall(P,rect(w,15-LOW,w/2,LOW),obs)
    if k.lod==2: return
    if i<=13 or i==40:
        for o in obs:
            if o.z<2: continue
            z=o.z+o.h
            if not k.lod: block(k,P,o.w+.49,-.24,.025,z+.14,z+.265,o.x,skip='back')
            if k.lod==0 and o.z<4:
                for side in SIDES:
                    block(k,P,.118,-.19,.023,z-.3,z+.16,o.x+side*(o.w*.5+.124),skip='back')
        if w>3:
            n=max(1,round(w/4))
            for j in range(n):
                block(k,P,.68,-.035,.62,15,16.21,w*j/n+.34)
                rail(k,w/n-.68,w*(j+.5)/n+.34,.23,15)
    if i in (0,2,4,6,8,10,12):
        for j in range(round(w/8)):
            x=w*(j+.5)/round(w/8)
            if i!=6 or abs(x-w/2)>10.5:
                k.flood(x,-6.3,1.41,(x,0,7.82),3050,12300)


def lightshed(k,x,y,w,d,z,h):
    # The roof lights have a vertical skirt and a very shallow cap.
    if k.lod==2:
        block(k,L,w,y,y+d,14.8,z+h,x)
        return
    block(k,P,w,y,y+d,14.8,z,x)
    ring=np.array(rect(w,d,x,y))
    def ring_at(inset,H): return np.column_stack([offset(ring,-inset),np.full(4,H)])
    with k.soot(.85): k.loft(L,[ring_at(.15,z),ring_at(.48,z+h*.76),ring_at(1.29,z+h)],angle=24)
    if not k.lod:
        for i,W in k.edges(ring):
            for t in np.linspace(.6,W-.6,round(W/1.05)):
                k.grid('aluminium',[[(t+u,a,b) for u in (-.035,.035)]
                       for a,b in [(.12,z),(.44,z+h*.77),(1.3,z+h+.03)]])


def roofs(k):
    for x,y,w,d,z,h in [
            (-57,12,23.8,11,15.21,1.95),(-32,8,26,14,15.32,1.43),(-12,6,11,16,15.28,1.82),
            (10,6,10,17,15.27,2.87),(23,8,14,16,15.32,3.26),(39,8,16.8,17,15.25,3.48),
            (58.8,12,21,12,15.27,3.15),(-60,26,12.2,36,16.05,3.6),
            (-37,24,27,15,15.35,1.89),(-12,26,20,13,15.22,1.63),
            (-28,44,49,23,15.23,1.97),(-57,76,42,33,15.53,1.27),
            (10,25,16,25,16.49,2.53),(12.3,50.8,24,14,19.15,2.65),
            (33.8,51,16,12,18.94,2.43),(47.8,27,12.33,33,16.59,2.15),
            (57.7,27,6.54,36,18.74,2.26)]:
        lightshed(k,x,y,w,d,z,h)
    belvedere(k)
    k.lathe(P,[(11,14.5),(11,21.18),(11.26,21.52)],30,39,n=8,angle=18)
    k.lathe(L,[(11.4,21.31),(10.61,22.14),(1.5,25.09)],30,39,n=8,angle=18)
    k.lathe(P,[(1.62,24.68),(1.62,25.65),(0,26.1)],30,39,n=8)
    if k.lod<2:
        for a in range(0,360,45):
            with k.at(30,39,yaw=a): k.plate(M,rect(.84,.67,0,24.83),y=-1.57)
    if k.lod<2:
        k.tube(M,[(-31.92,3.65,16.62),(-31.92,3.65,24.25)],.056,n=6)


def sainsbury_front(k,i,w):
    # Venturi's order, progressively squeezed towards the glass wall of the
    # alley. Narrow and wide doorways continue beneath the blind windows.
    openings=[]
    def doorway(x,width):
        openings.append(Window(x,-1.59,width,7.68,reveal=1.3,fill='glass-window',lit=.14,
                               frame=M,bars=(max(2,round(width/1.28)),3),bar=.09))
    def blind(x):
        openings.append(Window(x,9.82,1.34,2.56,frame=None,fill=P,surround=.15,reveal=.19,sooty=.79))
    if i==2 and k.lod<2:
        for x in np.arange(7.5,14.1,2.1):
            openings.append(Window(x,2.46,1.62,7.67,reveal=.27,frame=M,bars=(2,4)))
            openings.append(Window(x,-1.59,1.32,3.76,reveal=.84,frame=M,bars=(2,3)))
        doorway(17.1,2.74)
    if i==3:
        doorway(1.08,1.72)
        blind(3.72)
        pilaster(k,5.96)
    if i==4:
        doorway(2.87,4.94)
        doorway(7.92,2.46)
        for x in (3.77,7.55): blind(x)
        pilaster(k,6.03,.53)
        block(k,P,1.3,-.42,.08,LOW,3.16,6.03)
        if not k.lod:
            with k.soot(.75):
                k.text(D,'SAINSBURY WING',2.87,6.38,.32,y=-.026)
                k.text(M,'THE NATIONAL GALLERY',2.85,15.54,.87,y=-.18,proud=.089)
    if i==5:
        doorway(1.74,1.18)
        for x in (.58,2.95,4.06,5.24):
            pilaster(k,x,.43)
            block(k,P,1.1,-.43,.03,LOW,3,x)
    if i in (3,4,5):
        block(k,P,w,-.11,.84,15.31,16.61,w/2)
        k.flood(w/2,-4,.27,(w/2,0,9),3400,18400)
    if i==6 and k.lod==2:
        k.plate('glass-curtain',rect(w-.41,10.86,w/2,3.45),y=-.14)
    if i==6 and k.lod<2:
        for j in range(12):
            openings.append(Window(w*(j+.5)/12,3.45,3.39,10.86,fill='glass-curtain',frame=M,bars=(2,4)))
    if i==1 and k.lod<2:
        for j in range(5):
            openings.append(Window(8.27+j*3.12,-1.74,1.95,3.41,reveal=.26,frame=M,bars=(2,3)))
    k.wall(P,rect(w,15.35-LOW,w/2,LOW),openings)


def sainsbury(k):
    for i,w in k.edges(WING): sainsbury_front(k,i,w)
    k.floor(P,WING,z=15.35)
    k.prism(L,offset(WING,-1.25),(15.27,16.84))
    k.moulding(P,WING,14.59,.76,.47)
    for x in (-107,-99,-91):
        lightshed(k,x,7,7.72,36.3,17.13,1.93)
    block(k,L,33,45,54,16.7,22.32,-96.4)
    with k.at(-73.53,40):
        k.lathe(P,[(6.17,5.34),(6.17,15.06),(6.32,15.2),(6.32,15.47)],n=k.pick(32,16,8))
        k.dome(L,6.22,1.38,z=15.4)
        if k.lod<2:
            k.floor(P,circle(6.17,32),z=5.34,down=True)
            for side in SIDES:
                block(k,P,1.52,-5.09,5.09,LOW,5.41,side*2.52)
                with k.at(yaw=90+90*side):
                    for a in range(-16,17,8):
                        with k.at(yaw=a):
                            k.plate('glass-curtain',rect(.79,6.03,0,6.13),y=-6.23)


def forecourt(k):
    if k.lod==2: return
    for side in SIDES:
        with k.at(mirror=side<0):
            # Break for the two recessed doorways at Hampton and Getty.
            for a,b in ((16.77,29.68),(34.07,56.21)):
                w=b-a
                block(k,P,w,-2.81,3.29,LOW,.54,(a+b)/2)
                block(k,'grass',w-.18,-2.7,3.14,.5,.59,(a+b)/2)
                block(k,D,w,-2.89,-2.6,.48,.68,(a+b)/2)
                with k.tint('#596440'):
                    block(k,'paint',w-.29,-1.43,-.59,.56,1.52,(a+b)/2,.076)
                for h in (1.63,2.4):
                    block(k,M,w,-1.13,-1.042,h,h+.075,(a+b)/2,skip='')
                if not k.lod:
                    with k.piece() as picket:
                        block(k,M,.036,-1.099,-1.058,1.48,2.44,skip='top bottom back')
                    k.stamp(picket,[(x,0,0) for x in np.linspace(a,b,round(w/.145))])
                for x in np.linspace(a,b,round(w/2.15)+1):
                    block(k,M,.094,-1.13,-1.02,.57,2.54,x)
            block(k,P,4.31,-2.81,6.76,LOW,.58,31.88)
            k.steps(P,4.31,8,x=31.88,y=-2.81,z=.58,rise=.163)
            if not k.lod:
                block(k,M,2.12,3.15,3.99,12.36,12.48,10.42,skip='back')
                block(k,M,2.12,3.15,3.99,4.54,4.65,10.42,skip='back')
            with k.tint('#34313b'): block(k,'paint',2.02,3.18,3.26,4.59,12.42,10.42,skip='')
            with k.at(10.98,3.15,8.73,mirror=side<0), k.at(roll=-90): k.text(P,'Zurbarán',0,0,1.06)
            with k.at(8.1,-3.82,9.5,mirror=side<0), k.at(roll=-90):
                k.text(M,'NATIONAL',0,.065,.454)
                k.text(M,'GALLERY',0,-.51,.454)


def build(k):
    with k.at(yaw=16.35):
        with k.label('Wilkins'):
            for i,w in k.edges(RING): facade(k,i,w)
            k.floor(L,RING,z=15)
            if k.lod<2:
                k.moulding(P,RING,2.64,.31,.23,'string')
                k.moulding(P,RING,7.52,.28,.16,'string')
                k.entablature(P,FRONT,13,2,.56,closed=False,dentils=False)
        with k.label('porticoes'): porches(k)
        with k.label('lawns'): forecourt(k)
        with k.label('drums'): dome(k)
        with k.label('roof lights'): roofs(k)
        with k.label('Sainsbury'): sainsbury(k)
        for x in COLS:
            k.flood(x,-5.9,2.8,(x,-3.6,8.7),3000,3800)
        for x in (-7,-2.3,2.3,7):
            k.flood(x,-10.8,.48,(x,-4.2,3.35),3100,2400)
        for x in (-52,-42,-27,-20,20,27,42,52):
            k.flood(x,-4.6,1.06,(x,3.4,3.65),3100,3950)
        for x in (0,51.68,-51.68):
            for side in SIDES:
                k.flood(x+side*3.31,-1 if not x else 4.92,16.2,(x,6 if not x else 9.35,22.25),3400,5100)


export(site,build,'Wilkins Building and Sainsbury Wing, including the Rotunda link. May 2026.')
