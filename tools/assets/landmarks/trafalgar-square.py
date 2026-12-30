"""Trafalgar Square. Local survey frame centred on Nelson at E530018.7,
N180419.6, y up the square, x along the Gallery (16.35 degrees from east).
Plaza 9.35 m OD, rising to 12.2 at the north terrace. Steps 26.3 m wide,
two flanking retaining walls 26.2 m each, between quarter-circle stairs.
Fountain centres (-24.58,34.5), (26.03,34.4), 50.61 m apart. Each basin
has an 18.4 m square middle and four lobes reaching 14.2 m from centre.
Bowl diameter 6.4 m, upper lip 3.6 m over the plaza. OSM r5257684,
r13047719, w267217550/1 and r3962877, EA 1 m DSM and terrain sections.

Column 51.59 m from paving to hat (2006 conservation survey), figure 5.2 m.
The survey raster sees the pedestal but misses the entire shaft. Steps and
plinth from w150920358 and parts. 25.4 m tip to tip, 10.4, 8.75 and 7.16 m
square stages, bronze reliefs in a 5.5 m wide panel, fluted granite shaft
at 14.9–40.5 m tapering from 3.62 to 3.02 m, projecting abacus 5.08 m.
Intermediate heights scaled from the full elevation with Canada House behind.
"""
from lib import *

site = Site('trafalgar-square','Trafalgar Square',530018.7,180419.6,radius=116,
            replaces=['w150920358','w153342466','w153342473','w153342477','w1387454882','w1387454883'])
G, P, DARK = 'stone-granite', 'stone-portland', 'stone-dark'
METAL, PAINT, BLACK = 'iron-painted', 'paint', 'iron-black'
BRONZE, VERDIGRIS = '#383735','#44715f'
SIDES = (-1,1)
QUARTERS = (0,90,180,270)


def block(k, mat, w, d, z, top, bevel=0, skip='bottom'):
    k.box(mat,(-w/2,w/2),(-d/2,d/2),(z,top),bevel=bevel,skip=skip)


def mass(k, mat, rows, n, folds=0, depth=0):
    # Horizontal sections. Smooth cheeks and drapery without scaling normals.
    t = np.arange(n)*2*pi/n
    rings = []
    for x,y,z,w,d in rows:
        r = 1+depth*np.sin(folds*t+.8*z)
        rings.append(np.column_stack([x+r*w*np.cos(t),y+r*d*np.sin(t),np.full(n,z)]))
    k.loft(mat,rings,angle=84)


def oval(k,mat,x,y,z,w,d,h,n=8):
    t = np.arange(n)*2*pi/n
    k.grid(mat,[np.column_stack([x+w*cos(a)*np.cos(t),y+d*cos(a)*np.sin(t),np.full(n,z+h*sin(a))])
                for a in np.linspace(-pi/2,pi/2,max(4,n//2+1))],closed=True,angle=84)


def admiral(k):
    # Looking down Whitehall. The empty right sleeve is pinned across the
    # chest, left hand rests on the sword, coil of rope behind the left calf.
    m = G
    if k.lod==2:
        mass(k,m,[(0,0,0,.75,.41),(0,.06,2.7,.52,.45),(0,0,3.9,.81,.44),
                  (0,0,4.1,.35,.33),(0,0,5.2,.43,.5)],5)
        return
    n = k.pick(14,7,4)
    for s in SIDES:
        x = .45*s
        k.tube(m,[(s*.31,0,2.53),(s*.45,s*.2,1.37),(s*.56,s*.15,.76),
                  (s*.64,s*.19,.16)], [.35,.24,.26,.19],n=n)
        oval(k,m,s*.62,s*.19-.14,.13,.2,.4,.15,n)
    mass(k,m,[(0,.3,.13,.54,.4),(0,.47,1.1,.73,.46),(0,.35,2.4,.59,.32),
              (0,.26,3.65,.57,.21)],n)
    mass(k,m,[(0,.04,1.92,.67,.4),(0,0,2.59,.52,.36),(0,0,3.29,.65,.42),
              (0,.04,3.71,.79,.47),(0,.04,3.96,.57,.33),
              (0,-.02,4.1,.32,.27)],n)
    oval(k,m,0,-.09,4.31,.36,.36,.44,n)
    k.tube(m,[(.71,.04,3.68),(.85,.13,3.21),(.68,-.18,2.62)],
           [.24,.2,.16],n=n)
    k.tube(m,[(.7,-.21,2.76),(.73,-.18,2.17),(.93,.29,.04)],[.11,.093,.076],n=7)
    # Bicorne with the two high points fore and aft.
    k.extrude(m,[(-.69,5.19),(-.43,5.1),(-.26,4.98),(.03,5.04),
                 (.35,4.93),(.59,5.12),(.7,4.83),(.51,4.59),(-.41,4.5),
                 (-.63,4.78)],(-.29,.29),skip='',bevel=.04)
    if k.lod: return
    for s in SIDES:
        oval(k,m,.67*s,.02,3.82,.33,.38,.14,12)
        for i in range(8):
            a=i*pi/4
            k.tube(m,[(.67*s+.29*cos(a),.33*sin(a),3.84),
                      (.68*s+.32*cos(a),.37*sin(a),3.6)],.044,n=5)
        oval(k,m,s*.17,-.375,4.41,.18,.075,.08,8)
        oval(k,m,s*.32,-.08,4.32,.08,.09,.13,8)
        k.tube(m,[(s*.36,-.23,4),(s*.23,-.415,3.51),(s*.13,-.38,3.19)],.068,n=6)
    k.tube(m,[(-.68,.02,3.78),(-.71,-.12,3.26),(-.53,-.33,2.88),(.04,-.4,3.16)],
           [.19,.2,.17,.12],n=10)
    k.tube(m,[(0,-.34,4.47),(0,-.49,4.23)],[.074,.092],n=8)
    oval(k,m,.67,-.19,2.61,.18,.18,.25,12)
    for i in range(3):
        k.tube(m,[(.47+.56*cos(t),.69+.11*i,.73+.56*sin(t))
                  for t in np.arange(16)*pi/8],.105,n=6,closed=True)
    for x in (-.18,.18):
        for z in np.linspace(2.62,3.51,6): k.ball(m,.058,x,-.39,z,n=6)


def shaft(k):
    # Entasis in the upper two thirds. Each channel rounds out into the neck.
    radius = 1.81
    if not k.lod:
        a = np.arange(24*7)*2*pi/(24*7)
        dip = np.tile([0,.006,.072,.1,.1,.072,.006],24)
        rings = []
        for z,r,f in [(14.82,1.87,0),(15.13,1.81,0),(15.24,1.81,.8),(15.36,1.81,1),
                      (21.7,1.79,1),(31,1.69,1),(39.93,1.51,1),(40.05,1.51,.78),
                      (40.16,1.51,0),(40.32,1.54,0)]:
            rings.append(np.column_stack([(r-f*dip)*np.cos(a),(r-f*dip)*np.sin(a),np.full(len(a),z)]))
        k.grid(G,rings,closed=True,angle=22)
    else:
        k.lathe(G,[(radius,14.3),(1.79,21.7),(1.51,40.48)],n=k.pick(32,24,12))
    base = [(2.45,13.47),(2.52,13.58),(2.49,13.71),(2.29,13.81),(2.21,13.96),
            (2.12,14.12),(2.24,14.18),(2.32,14.31),(2.31,14.45),(2.11,14.57),
            (1.98,14.63),(1.98,14.77),(1.79,14.98)]
    k.lathe(G,k.pick(base,[base[i] for i in (0,2,5,7,12)],[(2.47,13.4),(1.75,14.98)]),n=k.pick(44,18,10))
    k.lathe(G,[(1.48,40.21),(1.73,40.26),(1.73,40.47),(1.52,40.54)],n=k.pick(40,18,10))
    with k.tint(BRONZE):
        if not k.lod:
            with k.at(z=40.5):
                k._capital(METAL,'corinthian',1.57,3.73,32,False,(0,360),1,0)
        else:
            k.lathe(METAL,[(1.48,40.39),(1.78,42.1),(2.28,43.82)],n=k.pick(24,14,8))
    q = 2.55
    corners = [(q*t,-q*(.76+.24*t*t)) for t in np.linspace(-1,1,k.pick(7,4,3))[:-1]]
    abacus = [(x*cos(a)-y*sin(a),x*sin(a)+y*cos(a)) for a in np.arange(4)*pi/2 for x,y in corners]
    k.prism(G,abacus,(43.83,44.29),bevel=.032,skip='')
    if not k.lod:
        k.sweep(G,abacus,[(0,43.98),(.084,44.05),(.084,44.18),(0,44.22)])
        with k.tint(BRONZE):
            for a in QUARTERS:
                with k.at(yaw=a+45):
                    k.tube(METAL,[(0,-1.42,41.64),(0,-1.88,42.61),(0,-2.72,43.35),(0,-3.25,43.68),
                                  (0,-3.02,43.84),(0,-2.88,43.69)],
                           [.13,.17,.21,.25,.18,.12],n=8)
                    oval(k,METAL,0,-2.91,43.48,.35,.34,.36,10)
    k.lathe(G,k.pick([(1.54,44.19),(1.54,44.44),(1.32,44.6),(1.25,44.87),(1.25,46.04),
                    (1.34,46.17),(1.34,46.39),(0,46.39)],
                   [(1.52,44.21),(1.26,44.91),(1.26,46.39),(0,46.39)],
                   [(1.39,44.16),(1.3,46.39),(0,46.39)]),n=k.pick(28,14,8))
    with k.at(z=46.39,yaw=-10): admiral(k)


def relief(k, side):
    # Low relief, modelled from the strong edges of the deck, rope ladders,
    # standards and clustered figures. Four different arrangements around Nelson.
    with k.tint('#222621'):
        k.box(METAL,(-2.4,2.4),(-2.885 if k.lod<2 else -2.98,-2.76),(5.81,10.64),bevel=.036)
    if k.lod: return
    with k.tint(BRONZE),k.at(y=-2.885,z=5.81):
        k.trim(METAL,rect(4.68,4.72,0,.05),[(-.05,-.01),(-.035,.084),(.045,.081),(.061,0)],closed=True)
        for z in (.21,.49,1.02):
            k.box(METAL,(-2.23,2.23),(-.052,.03),(z,z+.056))
        # Spar and billowing sail
        sense = 1 if side in (0,3) else -1
        with k.at(mirror=sense<0):
            k.extrude(METAL,[(-1.52,2.53),(-1.23,3.34),(-1.01,4.41),(.31,4.55),
                             (1.16,4.19),(.55,3.97),(.49,3.17),(-.81,3.23)],(-.042,.03))
            for x in (0,.35,.67):
                k.tube(METAL,[(1.11+x,-.03,2),(1.47+x,-.05,4.56)],.041,n=5)
            for z in np.arange(2.72,4.49,.26):
                p=1.11+(z-2)*.14
                k.tube(METAL,[(p,-.032,z),(p+.64,-.049,z+.1)],.027,n=4)
            k.tube(METAL,[(-2.21,-.046,3),(1.48,-.057,4.54)],.066,n=5)
            k.tube(METAL,[(-1.27,-.042,1.09),(-1.04,-.063,4.61)],.078,n=5)
        for i in range(9):
            x = (i-4)*.484
            z = (1.85,2.37,2.26,2.69,2.1,2.55,2.21,2.32,2.77)[(i+side*2)%9]
            if side==0 and abs(x)<.52: z = 1.42+.52*x
            lean = .17*sin(i*2.21)
            oval(k,METAL,x,-.094,z,.158,.093,.195,8)
            # Cocked hats, shoulder capes and coats break up the lower half.
            if i%3:
                k.extrude(METAL,[(x-.21,z+.13),(x-.17,z+.26),(x+.13,z+.25),
                                 (x+.24,z+.105)],(-.196,-.037),bevel=.016)
            k.extrude(METAL,[(x-.24+lean,z-.95),(x-.12,z-.22),(x+.11,z-.25),
                             (x+.31+lean,z-.97),(x+.37+lean,z-1.19),
                             (x+lean,z-1.05),(x+lean-.35,z-1.16)],(-.113,-.033))
            if i%2:
                k.tube(METAL,[(x-.14,-.09,z-.28),(x-.26,-.17,z-.17),(x-.36,-.13,z+.19)],
                       [.091,.074,.061],n=5)
                k.tube(METAL,[(x-.37,-.13,z+.04),(x-.06,-.09,z+1.31)],.027,n=4)
            k.tube(METAL,[(x,-.02,z-.22),(x+lean,-.02,z-.51),(x+lean,-.022,z-.9)],
                   [.2,.25,.175],n=7)
            k.tube(METAL,[(x,-.112,z-.29),(x-lean,-.14,z-.62),(x+2*lean,-.167,z-.55)],
                   [.082,.08,.055],n=5)
            if z>2:
                for s in SIDES:
                    k.tube(METAL,[(x+lean,-.043,z-.85),(x+s*.13,-.064,.76),
                                 (x+s*.16,-.07,.32)],[.115,.085,.064],n=5)


def panel(k,x,y,w):
    with k.at(x,y,.81):
        with k.soot(.87): k.plate(G,rect(w,.72),y=-.02)
        k.trim(G,rect(w,.72),[(-.032,0),(-.01,.05),(.057,.051),(.067,0)],closed=True)


def base(k):
    # Two shallow granite courses below recessed panels between the spurs.
    block(k,G,16.68,16.68,-2,.4,.023)
    block(k,G,16.26,16.26,.32,.7,.024)
    block(k,G,15.99,15.99,.59,1.65,.022)
    block(k,G,16.19,16.19,1.6,1.73,.029,'')
    with k.piece() as spur:
        block(k,G,3.21,9.91,-2,.39,.037)
        block(k,G,3.09,9.78,.33,.68,.018)
        block(k,G,2.88,9.66,.64,1.71,.02)
        block(k,G,2.97,9.75,1.65,1.81,.025,'')
        if k.lod<2: block(k,G,2.61,7.98,1.76,1.89,.026)
        if not k.lod:
            panel(k,0,-4.83,2.62)
            for s in SIDES:
                with k.at(yaw=s*90):
                    for x in (-3.81,-1.86,.09): panel(k,x*s,-1.44,1.77)
    k.stamp(spur,[place(yaw=a+45)@place(0,-11.47) for a in QUARTERS])
    if not k.lod:
        for a in QUARTERS:
            with k.at(yaw=a):
                for i in range(6): panel(k,(i-2.5)*1.94,-7.995,1.77)


    for w,lo,hi in [(10.39,1.63,2.58),(8.75,2.52,3.45),(7.16,3.32,4.42),
                    (5.66,4.29,11.76),(6.79,11.61,12.36),(5.37,12.21,13.5)]:
        block(k,G,w,w,lo,hi,.036,'' if lo==11.61 else 'bottom')
    if k.lod<2:
        path = rect(5.66,5.66,0,-2.83)
        k.sweep(G,path,[(.02,3.98),(.73,4.33),(.68,4.5),(.48,4.6),(.22,4.84),
                        (.13,5.1),(.13,5.19),(0,5.24)])
        k.sweep(G,path,[(0,11.22),(.21,11.29),(.25,11.49),(.57,11.73),(.64,11.8),
                        (.64,12.05),(.68,12.1),(.68,12.24),(.58,12.35),(-.21,12.99)])
        if not k.lod:
            with k.piece() as tooth:
                k.box(G,(-.084,.084),(-.33,0),(0,.29),bevel=.013)
            k.stamp(tooth,k.along(path,.32,z=11.35,out=.135))
    with k.tint(BRONZE):
        for i,a in enumerate(QUARTERS):
            with k.at(yaw=a): relief(k,i)


def lion(k):
    # Landseer's couchant lion. Y runs back from the toes to the tail.
    # The near version has shaped shoulders, ribs, cheeks, brows and mane.
    m = METAL
    if k.lod==2:
        mass(k,m,[(0,3.24,0,1.28,3.26),(0,3.58,1.41,1.14,2.97),
                  (0,2,1.77,1.07,1.56),(0,1.9,3.18,.77,.86)],6)
        return
    n = k.pick(16,8,5)
    # Repose with folded rear legs, hocks under the flanks.
    mass(k,m,[(0,3.82,-.03,.76,2.63),(0,3.81,.37,.91,2.78),
              (0,3.81,1.07,.97,2.53),(0,3.68,1.54,.72,2.18),
              (0,3.16,1.73,.54,1.78),(0,2.49,1.89,.36,.71)],n)
    for s in SIDES:
        if not k.lod:
            oval(k,m,.69*s,5.28,.76,.55,1.03,.87,14)
            k.tube(m,[(s*.73,5.66,.87),(s*.84,4.72,.57),(s*.95,4.31,.26),
                      (s*.8,5.51,.14)],[.41,.33,.22,.14],n=10)
            oval(k,m,.93*s,4.15,.23,.28,.62,.23,10)
        # Long straight forelegs and much broader pads.
        k.tube(m,[(s*.68,2.46,1.3),(s*.75,2.31,.46),(s*.72,1.61,.35),
                  (s*.72,.75,.28),(s*.72,.53,.23)],
               [.42,.45,.355,.28,.31],n=n)
        oval(k,m,s*.72,.44,.22,.396,.43,.226,n)
        if not k.lod:
            for i in range(4):
                q = (i-1.5)*.18
                oval(k,m,s*(.72+q),.177+.81*q*q,.167,.119,.216,.154,9)
    # Ripple the silhouette of a continuous pelt. Locks flow out from the
    # parting at the forehead and over the shoulder, turning at the breast.
    mane = [(2.46,.04,.81,1.19),(2.33,.57,1.04,1.42),(2.33,1.09,1.14,1.55),
            (2.28,1.63,1.13,1.51),(2.26,2.12,1.03,1.41),(2.07,2.65,1.0,1.21),
            (1.89,2.99,.86,1.06),(1.77,3.23,.62,.72),(1.68,3.34,.21,.36)]
    if k.lod:
        mass(k,m,[(0,*r) for r in mane[::2]],9)
    else:
        rows = []
        t = np.arange(76)*pi/38
        for y,z,w,d in mane:
            phase = 1.12*sin(z*4)+1.63*np.cos(t*3-1.3*z)
            r = 1+.055*np.sin(19*t+phase)+.02*np.cos(27*t-1.54*z)
            rows.append(np.column_stack([w*np.cos(t)*r,y+d*np.sin(t)*r,z+.077*np.cos(t*10+z)]))
        k.loft(m,rows,angle=75)
    mass(k,m,[(0,1.09,1.78,.38,.44),(0,1.19,1.94,.54,.53),(0,1.31,2.45,.68,.67),
              (0,1.34,2.78,.71,.63),(0,1.51,3.09,.61,.61),(0,1.72,3.23,.4,.39)],n)
    oval(k,m,0,.77,2.16,.45,.43,.24,n)
    if k.lod: return
    oval(k,m,0,.71,1.78,.37,.31,.17,12)
    with k.soot(.24): oval(k,m,0,.57,1.96,.398,.177,.177,12)
    for s in SIDES:
        oval(k,m,.19*s,.635,2.16,.292,.325,.198,12)
        oval(k,m,.635*s,1.51,2.89,.235,.135,.242,12)
        with k.soot(.55):
            oval(k,m,.65*s,1.421,2.9,.143,.08,.162,10)
        k.tube(m,[(s*.5,1,2.28),(s*.38,.79,2.44),(s*.28,.73,2.47)],
               [.18,.097,.086],n=10)
        # Deep-set eyes, triangular nose and fangs in the open jaw.
        with k.soot(.56):
            oval(k,m,.325*s,.722,2.6,.109,.069,.063,10)
        k.tube(m,[(s*.07,.81,2.79),(s*.23,.712,2.73),(s*.48,.77,2.75),
                  (s*.67,1.07,2.68)],[.137,.088,.085,.064],n=8)
        k.tube(m,[(.26*s,.465,2.052),(.27*s,.451,1.9)],[.046,.012],n=6)
        oval(k,m,.21*s,.31,2.33,.082,.05,.07)
        # Wave about the eyes and ragged edge either side of the jaw.
        for i in range(5):
            q = i/4
            k.tube(m,[(s*(.03+.16*q),1.33+.13*q,3.26),(s*(.23+.2*q),1+.16*q,3.23),
                      (s*(.46+.11*q),.914+.31*q,3.09),(s*(.69+.12*q),1.05+.43*q,2.83),
                      (s*(.71+.18*q),1.17+.45*q,2.47)],[.08,.092,.114,.11,.036],n=6)
            k.tube(m,[(s*(.26+.43*q),1,2.19+.52*q),(s*(.39+.31*q),.906+.11*q,1.83+.31*q),
                      (s*(.37+.42*q),.84+.35*q,1.52+.14*q),(s*(.25+.58*q),1.04+.3*q,.99+.08*i)],
                   [.16,.143,.09,.01],n=7)
    k.tube(m,[(0,.8,2.8),(0,.62,2.58),(0,.476,2.31)],[.134,.163,.211],n=12)
    with k.soot(.48):
        mass(k,m,[(0,.336,2.207,.059,.039),(0,.315,2.35,.217,.091),(0,.35,2.403,.156,.044)],10)


    oval(k,m,0,1.66,3.201,.52,.61,.189,14)
    for s in SIDES:
        oval(k,m,.635*s,1.19,2.58,.195,.412,.545,12)
        oval(k,m,.568*s,1.08,2.227,.21,.368,.353,12)
        oval(k,m,.197*s,.793,2.65,.314,.137,.267,10)
        k.tube(m,[(s*.16,1.04,3.206),(s*.27,.889,3.064),(s*.37,.77,2.88)],
               [.157,.18,.129],n=9)
    k.tube(m,[(.45,5.65,.74),(.25,6.31,.58),(-.45,6.37,.33),(-1,5.65,.19),
              (-1.14,4.91,.13),(-1.09,4.29,.11),(-.96,3.94,.147)],
           [.16,.14,.107,.102,.112,.131,.176],n=9)


def monument(k):
    with k.label('pedestal'): base(k)
    with k.label('column'): shaft(k)
    with k.label('lions'):
        with k.piece() as cat, k.tint(BRONZE): lion(k)
        k.stamp(cat,[place(yaw=a+45)@place(0,-15.37,1.875) for a in QUARTERS])
    if not k.lod:
        for a in QUARTERS:
            with k.at(yaw=a):
                k.flood(0,-16.43,1.65,(0,0,5.3),3760,12900)
                k.flood(0,-16.2,3.32,(0,0,13),3650,16800)
                k.flood(10,-16.42,1.82,(8,-8,2.24),3950,4250)
                k.flood(-10,-16.42,1.82,(-8,-8,2.24),3950,4250)
                k.flood(0,-2.81,12.93,(0,0,24),3600,4900)
                k.flood(0,-12.1,3,(0,0,43),3620,14200)


def basin(k):
    n = k.pick(20,8,4)
    edge = []
    for a in QUARTERS:
        q = radians(a)
        # Four re-entrant corners between the semicircular ends.
        for x,y in [(-9.22,-9.22),*((5.19*cos(t),-9.22+5.19*sin(t)) for t in np.linspace(pi,2*pi,n+1))]:
            edge.append((x*cos(q)-y*sin(q),x*sin(q)+y*cos(q)))
    k.prism(G,edge,(-1.91,.54 if k.lod<2 else .62),angle=21)
    if k.lod<2:
        k.sweep(G,edge,k.pick([(-.04,.32),(.05,.35),(.11,.41),(.11,.621),(.067,.675),
                               (-.6,.675),(-.63,.63),(-.63,.53)],
                              [(0,.35),(.1,.43),(.1,.67),(-.62,.67),(-.62,.52)],[]))
    # This set has no animated water material. Keep a separate, opaque
    # horizontal plane above the basin and below the polished stone lip.
    with k.tint('#8daea5'), k.shade(.95):
        k.floor(METAL,offset(edge,-.59),z=k.pick(.565,.588,.75))


def jets(k):
    # The aerated centre is short and foamy. Little streams run down from
    # the broad lip of the upper dish into the tray below it.
    if k.lod==2: return
    m = PAINT
    rng = random.Random(366)
    with k.tint('#becfc7'), k.shade(.94):
        for i in range(k.pick(24,7,2)):
            with k.at(yaw=i*137.5):
                h = rng.uniform(.49,1.27)
                r = rng.uniform(.12,.49)
                k.tube(m,[(0,-.27,3.55),(0,-.31,3.6+h*.66),(0,-.36-r*.28,3.62+h),
                          (0,-.48-r*.55,3.62+h*.72),(0,-.57-r,3.56)],
                       [.066,.054,.025,.014,.006],n=k.pick(4,3,3))
        if not k.lod:
            for i in range(132):
                with k.at(yaw=i*137.5+rng.uniform(-1.2,1.2)):
                    r = rng.uniform(.06,.41)
                    w = rng.uniform(.008,.034)
                    k.tube(m,[(0,-1.72,3.68),(0,-1.83,3.64),(0,-1.87-r*.37,3.36),
                              (0,-1.9-r*.77,2.88),(0,-1.9-r,2.23)],[w,w,.72*w,.57*w,.42*w],n=4)
    with k.tint('#b4c5ac'),k.shade(.95):
        k.lathe(METAL,[(2.69,2.24+k.air),(0,2.24+k.air)],n=32)

    if not k.lod:
        for a in QUARTERS:
            with k.at(yaw=a): k.flood(0,-7.22,.87,(0,0,2.9),5900,2800,'#84bfe1')


def triton(k):
    # Curving bronze group in each pool. Tail and dorsal fin break above water.
    m = METAL
    if k.lod==2: return
    if k.lod==1:
        k.tube(m,[(-1,0,.4),(0,0,1.35),(.55,0,1.79),(1.54,0,.6)],
               [.23,.47,.27,.22],n=5)
        return
    k.tube(m,[(-1.82,0,.53),(-1.32,.18,.86),(-.8,.28,1.01),(-.26,.18,.89),
              (.03,.03,1.08),(.25,-.01,1.53),(.42,0,1.81)],
           [.12,.18,.245,.31,.28,.245,.123],n=10)
    oval(k,m,.54,0,1.93,.21,.19,.245,10)
    oval(k,m,.23,-.02,1.5,.23,.4,.186,10)
    for s in SIDES:
        k.tube(m,[(.23,s*.26,1.5),(.52,s*.41,1.29),(1.1,s*.16,1.51)],
               [.112,.085,.065],n=7)
        k.tube(m,[(-1.22,s*.09,.8),(-1.68,s*.29,1.06),(-1.94,s*.4,1.27)],
               [.12,.147,.023],n=7)
    k.tube(m,[(.43,0,.5),(.61,0,.99),(.97,0,1.25),(1.34,0,1.24),(1.6,0,1.04)],
           [.15,.17,.28,.244,.088],n=10)
    k.extrude(m,[(.88,1.24),(.73,1.67),(1.18,1.41),(1.31,1.24)],(-.06,.06),skip='')
    with k.tint('#c4dfdd'),k.shade(.94):
        k.tube(PAINT,[(1.54+1.53*t,0,1.11+.93*t-1.54*t*t) for t in np.linspace(0,1,9)],
               .029,n=5)


def fountain(k):
    basin(k)
    # Lutyens' drum has a shallow bell foot, a torus at the shoulder,
    # a fluted dark stem and just one overflowing upper bowl.
    lower = [(2.95,.46),(2.95,.79),(3.04,.97),(3.21,1.13),(3.21,1.26),
             (2.92,1.26),(2.85,1.36),(2.8,1.65),(2.66,1.74),(2.72,1.78),
             (2.79,1.87),(2.76,1.99),(2.65,2.08),(2.81,2.16),(2.81,2.24),(0,2.24)]
    upper = [(.46,2.18),(.63,2.57),(1.05,2.66),(1.06,2.72),(.53,2.76),
             (.42,2.92),(.58,3.02),(1.28,3.13),(1.59,3.3),(1.78,3.52),(1.79,3.68),
             (1.71,3.68),(1.64,3.56),(0,3.55)]
    for prof,mid,far in [(lower,(0,1,3,4,5,7,10,14,15),(0,4,14,15)),
                         (upper,(0,1,3,5,7,9,10,13),(0,5,10,13))]:
        k.lathe(DARK,[prof[i] for i in k.pick(range(len(prof)),mid,far)],n=k.pick(48,22,10))


    if not k.lod:
        # Pale inlaid paving bands at the corners of each basin.
        for a in QUARTERS:
            with k.at(yaw=a):
                for x0,x1 in ((-11.49,-5.79),(5.79,11.49)):
                    pts = [(x0,-11.49),(x1,-11.49),(x1,-10.81),(x0,-10.81)]
                    k.quad(P,*[(x,y,.061+.00182*(34.45+x*sin(radians(a))+y*cos(radians(a)))) for x,y in pts])

    with k.tint(VERDIGRIS):
        for a in (-90,90):
            with k.at(yaw=a),k.at(0,-10.77,yaw=90): triton(k)
    jets(k)


def stair(k, x1, x2, y, steps):
    # (going, height) pairs, including the long intermediate landing.
    z = .145
    if k.lod==2:
        d = sum(g for g,h in steps)
        h = sum(h for g,h in steps)
        # A shallow crown prevents the downhill edge of the coarse ramp
        # cutting back into the sampled terrain between landings.
        rows = [(0,.18),(.45,.23),(.81,.15),(1,0)]
        for (a,u),(b,v) in zip(rows,rows[1:]):
            lo,hi = y+d*a,y+d*b
            z0,z1 = z+h*a+u,z+h*b+v
            k.loft('paving',[[(x1,lo,-1.8),(x2,lo,-1.8),(x2,hi,-1.8),(x1,hi,-1.8)],
                             [(x1,lo,z0),(x2,lo,z0),(x2,hi,z1),(x1,hi,z1)]])

        return
    for g,h in steps:
        k.box('paving',(x1,x2),(y,y+g),(-1.8,z+h),bevel=.012,skip='bottom')
        y += g
        z += h


def handrail(k,x):
    post = [(60,.33),(61.67,1.04),(63.39,1.63),(65.91,1.63),(68.04,2.36),(70.51,2.98)]
    for y,z in post:
        k.tube('steel',[(x,y,z-.32),(x,y,z+.91)],.036,n=6)
    for h in (.56,.92):
        k.tube('steel',[(x,y,z+h) for y,z in post],.042,n=7)


def terrace(k):
    # The slope in the terrain mesh runs through the steps. Each riser and
    # retaining wall has its own buried foundation to meet the ground there.
    steps = [(.403,.166)]*8+[(2.55,0)]+[(.448,.159)]*10
    stair(k,-12.63,13.32,59.92,steps)
    # The 1 m terrain rounds off the east corner by just over two
    # metres. A battered granite cheek hides the high cells at the landing.
    k.box(G,(11.96,13.39),(61,70.84),(-1.56,3.02),skip='bottom',bevel=.02)
    k.box(G,(11.96,13.43),(60.94,70.91),(2.98,3.21),bevel=.028,skip='bottom')
    with k.at(x=10.84,y=60.8,yaw=90):
        k.extrude(G,[(0,-1.55),(9.24,-1.55),(9.24,3.04),(3.32,2.84),(0,.9)],(-1.21,0),skip='',bevel=.022)
    k.box(G,(51.29,52.83),(56.15,61.75),(-1.73,2.14),skip='bottom',bevel=.024)
    if not k.lod:
        for x in (-12.16,-7.8,-3.7,.33,4.38,8.49,10.47): handrail(k,x)
    for s in SIDES:
        x0 = -12.74 if s<0 else 13.46
        with k.at(x0,61.25,mirror=s<0):
            k.box(G,(-.1,26.34),(0,9.93),(-1.63,3.007),skip='bottom')
            k.box(G,(-.35,.17),(-.42,10),(-1.67,3.14),skip='bottom')
            if k.lod<2:
                k.box(G,(-.22,26.45),(-.19,.14),(2.57,2.95),bevel=.024)
                k.box(DARK,(.09,26.27),(-.18,.14),(-1.57,.6),bevel=.021,skip='bottom')
            k.balustrade(G,[(.16,.03),(26.06,.03)],3.007,1.14,closed=False,pier=4.37,spacing=.38,w=.56)
            k.balustrade(G,[(0,.18),(0,9.82)],3.007,1.14,closed=False,pier=4.87,spacing=.38,w=.56)
            # Glass lift shafts on the upper pavement.
            with k.at(13.5,5.15):
                block(k,'glass-curtain',1.93,3.39,2.95,5.55,skip='bottom')
                if k.lod<2:
                    block(k,'steel',2.06,3.52,5.49,5.68,.016,'')
                    for a in SIDES:
                        for b in SIDES:
                            with k.at(a*.955,b*1.677): block(k,'steel',.127,.127,2.97,5.52)
            if k.lod<2:
                # Door and two flanking openings at the foot of the lifts.
                for i in range(3):
                    x = 13.38+(i-1)*3.07
                    k.box(BLACK,(x-1.18,x+1.18),(-.26,.05),(.23,2.45))
                    if k.lod: continue
                    k.box('glass-curtain',(x-1.06,x+1.06),(-.28,-.22),(.26,2.35))
                    for u in (-1.1,0,1.1): k.box('steel',(x+u-.05,x+u+.05),(-.32,-.25),(.2,2.4))
                    k.box('steel',(x-1.16,x+1.16),(-.34,-.27),(2.05,2.16))
                with k.tint(BRONZE), k.at(6.21,-.24):
                    block(k,G,1.29,.94,-1.65,1.7,.024)
                    mass(k,METAL,[(0,0,1.68,.31,.25),(0,-.02,2.12,.54,.32),
                                  (0,-.05,2.27,.17,.18)],8)
                    oval(k,METAL,0,-.09,2.47,.204,.197,.301)
                if not k.lod and s>0:
                    with k.tint(BRONZE),k.at(23.85,-.37):
                        block(k,G,1.31,1.02,-1.65,1.71,.028)
                        mass(k,METAL,[(0,0,1.68,.32,.23),(0,0,2.07,.48,.28),
                                      (0,-.04,2.21,.19,.22)],9)
                        oval(k,METAL,0,-.09,2.4,.21,.203,.27)
                for x in (2.49,20.32):
                    k.box(G,(x-1.72,x+1.72),(-1.32,-.78),(.49,.68),bevel=.027)
                    for i in (-1.38,1.38):
                        k.box(G,(x+i-.16,x+i+.16),(-1.24,-.84),(-1.7,.57),skip='bottom')
        # Lateral stairs turning through ninety degrees at each end, with
        # the shallow curved return of the parapet on the outer arc.
        x = -41.59 if s<0 else 42.74
        with k.at(x,61.61,mirror=s<0):
            stair(k,0,9.66,-5.1,[(.425,.158)]*12)
            arc = [(9.77*cos(t),9.22*sin(t)) for t in np.linspace(0,pi/2,k.pick(15,7,3)+1)]
            k.prism('paving',[(0,0),*arc],(-1.6,2.041))
            with k.at(y=9.18,yaw=90,z=1.896):
                stair(k,-9.21,.02,-.03,[(.455,.161)]*6)
            k.balustrade(G,arc,2.041,1.15,closed=False,pier=2.5,spacing=.38,w=.51)


def streetlight(k, bude=False, police=False):
    m = G if bude else BLACK
    h = 6.53 if bude else 4.52
    foot = .94 if bude else .32
    if k.lod==2:
        k.lathe(m,[(foot,-1.8),(foot,2.83),(.39,h),(.51,h+1.36),(0,h+1.7)],n=4)
        return
    if bude:
        p = [(1.07,-1.79),(1.07,.38),(.98,.61),(.94,.64),(.94,3.42),
             (1.02,3.45),(1.06,3.56),(.97,3.76),(.79,3.82),(.53,4.13),(.43,4.34),(.29,h)]
        k.lathe(G,p if not k.lod else [p[i] for i in (0,1,3,4,6,9,11)],n=8)
        if police and not k.lod:
            k.box(BLACK,(-.39,.39),(-.93,-.78),(.29,2.66),bevel=.017)
            for z in (1.61,1.93,2.25):
                for x in (-.14,.14):
                    k.box('glass-shop',(x-.111,x+.111),(-.954,-.88),(z,z+.232))
    else:
        p = [(.36,-1.72),(.36,.2),(.32,.25),(.25,.39),(.25,1.08),
             (.29,1.15),(.26,1.22),(.146,1.54),(.097,4.19),(.16,4.27),(.16,h)]
        k.lathe(BLACK,p if not k.lod else [p[i] for i in (0,1,4,7,10)],n=k.pick(10,5,4))
    w = .68 if bude else .36
    top = h+w*2.32
    k.lathe(BLACK,[(.13,h-.16),(w*.8,h+.11),(w*.8,h+.21)],n=8)
    k.lathe('clock-face',[(w*.66,h+.2),(w,top)],n=8)
    k.lathe(BLACK,[(w*1.13,top-.04),(w*1.16,top+.02),(w*.22,top+w*.49),
                   (w*.17,top+w*.84),(0,top+w*1.02)],n=8)
    if not k.lod:
        for a in range(8):
            with k.at(yaw=a*45+22.5):
                k.tube(BLACK,[(0,-w*.68,h+.18),(0,-w,top)],.031,n=5)


def lighting(k):
    for x,y,h in [(-51.2,10.58,0),(51.28,10.82,0),(-38.86,70.87,3),(39.97,71.06,3)]:
        with k.at(x,y,h,yaw=90 if x<0 else -90): streetlight(k,True,x>0 and y<15)
    if k.lod==2:
        with k.piece() as post:
            k.lathe(BLACK,[(.176,-1.7),(.121,4.53),(.475,5.23),(0,5.75)],n=4)
        k.stamp(post,[(-48,-4),(-33,-9),(-16.6,-12.3),(16.9,-12.8),(33,-10),(48,-4),
                      (-16,16),(17,16),(-51,28),(52,28),(-51,45),(52,45),
                      (-12.8,61.2,3),(13.47,61.2,3),(-30.5,61.2,3),(31.7,61.4,3)])
        return
    with k.piece() as lamp: streetlight(k)
    k.stamp(lamp,[(-48.42,-4.05),(-32.97,-8.92),(-16.63,-12.3),(16.9,-12.84),(32.95,-10.19),
                  (47.82,-4.33),(-51.21,27.88),(-51.3,44.84),(51.84,27.97),(52.43,44.92),
                  (-16.21,16.15),(17.33,16.19),(-51.33,61.52,2.04),(52.99,61.66,2.04),
                  (-12.71,71.15,3),(13.54,71.08,3),
                  *((x,61.34,3) for x in (-30.51,-21.65,-12.77,13.47,22.65,31.7))])


def uniform(k,mat,horse=False,coat=False):
    n = k.pick(10,5,4)
    if k.lod==2:
        mass(k,mat,[(0,0,0,.33,.26),(0,0,1.83,.48,.31),(0,0,2.57,.21,.19)],4)
        return
    if not horse:
        for s in SIDES:
            k.tube(mat,[(s*.23,s*.17,.04),(s*.19,s*.12,.6),(s*.17,0,1.28)],
                   [.105,.159,.19],n=n)
            oval(k,mat,s*.23,s*.17-.085,.1,.12,.24,.102,n)
    mass(k,mat,[(0,.04,.24 if coat else .92,.44,.38),(0,0,1.33,.27,.2),
                (0,.01,1.94,.42,.249),(0,-.03,2.1,.18,.144)],n)
    oval(k,mat,0,-.047,2.29,.191,.214,.251,n)
    for s in SIDES:
        k.tube(mat,[(s*.33,0,1.93),(s*.49,.012,1.59),(s*.31,-.27,1.48+.18*s)],
               [.17,.111,.086],n=n)
    if not k.lod:
        k.lathe(mat,[(.21,2.38),(.22,2.51),(0,2.58)],n=10)
        k.tube(mat,[(.3,-.25,1.84),(.4,-.22,1.19),(.56,.29,.2)],.049,n=6)


def rider(k):
    m = METAL
    if k.lod==2:
        k.lathe(m,[(1.19,0),(1.1,2.13),(.56,2.77),(.34,3.41),(0,3.41)],n=5)
        return
    n = k.pick(12,6,4)
    oval(k,m,0,0,1.51,.47,1.4,.55,n)
    for s in SIDES:
        for a in SIDES:
            k.tube(m,[(s*.24,.93*a,1.56),(s*.257,a+.11*s,1.04),(s*.26,.96*a+.18*s,.66),
                      (s*.28,.91*a+.26*s,.04)],[.253,.14,.092,.082],n=n)
        k.tube(m,[(s*.17,0,1.98),(s*.49,-.32,1.75),(s*.52,-.21,1.1)],
               [.184,.137,.082],n=n)
    k.tube(m,[(0,.94,1.84),(0,1.44,1.52),(0,1.57,.88),(0,1.76,.49)],
           [.176,.15,.172,.087],n=n)
    k.tube(m,[(0,-.76,1.6),(0,-1.11,2.23),(0,-1.28,2.6),(0,-1.7,2.21)],
           [.45,.34,.25,.144],n=n)
    with k.at(z=.79): uniform(k,m,horse=True)
    if not k.lod:
        for s in SIDES:
            k.tube(m,[(s*.12,-1.19,2.69),(s*.16,-1.23,2.92)],[.073,.02],n=6)
            k.tube(m,[(s*.31,-.27,2.29),(s*.33,-1.01,1.93),(s*.14,-1.63,2.25)],.027,n=5)


def figure(k):
    m = METAL
    if k.lod==2:
        mass(k,m,[(0,0,0,.53,.41),(0,0,2.5,.6,.42),(0,0,3.12,.29,.19)],5)
        return
    n = k.pick(12,6,4)
    for s in SIDES:
        k.tube(m,[(s*.18,0,1.42),(s*.18,s*.243,.79),(s*.2,s*.53,.17)],
               [.221,.152,.094],n=n)
        oval(k,m,s*.2,s*.53-.12,.117,.118,.214,.097,n)
        k.tube(m,[(s*.399,0,2.186),(s*.557,s*.104,1.812),(s*.55,s*.2,1.36)],
               [.143,.112,.074],n=n)
    mass(k,m,[(0,.28,.84,.52,.58),(0,.06,1.31,.47,.357),(0,0,1.75,.313,.212),
              (0,-.04,2.02,.415,.343),(0,0,2.26,.437,.233),(0,.045,2.42,.162,.144),
              (0,.04,2.63,.132,.159)],n)
    oval(k,m,0,0,2.77,.243,.232,.312,n)
    oval(k,m,0,.116,2.94,.283,.279,.223,n)


def statues(k):
    # Napier, Havelock, George IV and the Fourth Plinth respectively.
    for i,(x,y,z) in enumerate([(-40.13,10.67,-.05),(40.46,10.58,-.04),
                                 (41.52,59.1,.19),(-40.21,59.21,.2)]):
        with k.at(x,y,z):
            d = 2.77 if i<2 else 4.71
            h = 4.46 if i<2 else 5.09
            for w,a,b in [(2.8,-1.9,.29),(2.51,.24,.7),(2.28,.63,1.04),(1.94,.97,h-.56),
                          (2.31,h-.68,h-.27),(2.08,h-.31,h)]:
                block(k,G,w,d-2.77+w,a,b,.027,skip='' if b==h-.27 else 'bottom')
            if not k.lod:
                k.moulding(G,rect(1.94,d-.83,0,-(d-.83)/2),1.04,.32,.19,'plinth')
                if i<2:
                    with k.soot(.41):
                        k.text(G,('NAPIER','HAVELOCK')[i],0,2.93,.23,.029,y=-.966)
            with k.at(z=h-.02),k.tint(BRONZE):
                if i<2: uniform(k,METAL,coat=not i)
                elif i==2: rider(k)
                else:
                    # A blue silhouette for the changing 2026 commission.
                    with k.tint('#284494'),k.at(yaw=39):
                        figure(k)


def plaza(k):
    # Warped paving. The south edge follows the kerb inside the bend and
    # dips a little as it approaches Whitehall.
    grid = []
    for t in np.linspace(0,1,k.pick(14,7,4)):
        row = []
        for x in (-50,-47,-42,-32,-20,-10,0,10,20,32,42,47,50):
            edge = -12.98+.004*x*x+max(abs(x)-46,0)*1.13
            y = edge+t*(59.79-edge)
            row.append((x,y,.043+.00182*y+.011*min(y,0)))
        grid.append(row)
    k.grid('paving',grid)
    for edge in (grid[0],grid[-1][::-1],[r[0] for r in grid[::-1]],[r[-1] for r in grid]):
        k.grid(G,[[(x,y,-1.96) for x,y,z in edge],edge])
    if k.lod==2: return
    with k.piece() as bollard:
        p = [(.13,-1.63),(.13,.19),(.11,.24),(.093,.53),(.123,.56),(.123,.62),(.087,.65),
             (.086,.87),(.139,.92),(.127,.97),(.083,1.06),(0,1.11)]
        k.lathe(BLACK,p if not k.lod else [p[i] for i in (0,7,9,11)],n=k.pick(8,4,3))
        if not k.lod:
            k.lathe('gilt',[(.125,.39),(.121,.446)],n=8)
    k.stamp(bollard,[(x,-13.51+.00442*x*x,-.12) for x in np.linspace(-45,45,41) if abs(x)>1.92])
    if not k.lod:
        for x in np.arange(-43.875,44,2.25):
            if abs(x)>3:
                k.tube(BLACK,[(x-1.125,-13.51+.00442*(x-1.125)**2,.67),
                              (x+1.125,-13.51+.00442*(x+1.125)**2,.67)],.028,n=5)
        # Low pale bollards square off the outer corners of the fountain forecourt.
        with k.piece() as stop:
            k.lathe(G,[(.34,-1.66),(.34,.24),(.25,.33),(.235,.86),(.3,.94),(.26,1.03),(0,1.03)],n=10)
        k.stamp(stop,[(s*x,10.71) for s in SIDES for x in (27,30,33,36,44,47)])
        k.stamp(bollard,[(x,10.7) for x in (-46.34,-24.27,29.08,46.29)])


def build(k):
    with k.at(yaw=16.35):
        with k.label('paving'): plaza(k)
        with k.at(y=-.13,yaw=.47): monument(k)
        with k.label('fountains'):
            with k.piece() as pool: fountain(k)
            k.stamp(pool,[(-24.58,34.5),(26.03,34.4)])
        # At the west lip of the east pool the water level has bled two
        # metres into the bare-earth raster. Fan the outer course of flags
        # down from the stone rim to the level of the surrounding pavement.
        with k.label('pool apron'):
            t = np.linspace(.51*pi,1.49*pi,k.pick(32,16,9))
            k.grid('paving',[np.column_stack([16.81+r*np.cos(t),34.4+r*np.sin(t),
                    np.full(len(t),z)]) for r,z in
                    [(7.9,.055),(6.28,.325),(5.77,.415),(4.47,.421)]])

        with k.label('plinths'): statues(k)
        with k.label('north terrace'): terrace(k)
        with k.label('lamps'): lighting(k)


export(site,build,"Nelson's Column, Landseer's lions, the four plinths, fountains and north terrace. "
       "[exempt laser: EA 1 m DSM has no returns above the 14 m column base. The 2006 survey gives 51.59 m.] "
       "[exempt footprint: the paving, terrace stairs, parapets, fountains and street lamps have no building outlines.]")
