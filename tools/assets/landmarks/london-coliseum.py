"""London Coliseum, the tower above the St Martin's Lane front.
Centre 530095.3 180649.9, street 16.2 OD. Measured building parts w151297132
and w151297139: 8.32 x 8.40 m, turn 3.65 degrees, square stage from 14 to
21 m, colonnade to 28, lantern 5.1 m diameter up to 33. Upper fittings and
axle from baked roof parts, 39.1 m to crown. Laser sees the stonework but
looks through the open globe. Iron sphere scaled to the 25 October 2026 view.
The theatre and the surveyed frontage below the cornice remain in the tile.
"""
from lib import *

E,N=530095.3,180649.9
BARREL=[(E+x,N+y) for x,y in ((-2.4,-8.6),(3.9,-8.1),(1.9,17.7),(-4.3,17.3))]
site=Site('london-coliseum','London Coliseum',E,N,y=16.2,replaces=['w151297132',BARREL],radius=42)
S,D,I,G='stone-bath','stone-dark','iron-black','gilt'
R=2.08


def letters(k):
    # One turn of eight high open letters. Project the strokes onto the sphere.
    alphabet=[
        [[(.9,.73),(.34,1),(-.54,.94),(-.92,.55),(-.92,-.55),(-.54,-.94),(.34,-1),(.9,-.73)]],
        [[(.95,.61),(.59,.96),(0,1),(-.59,.96),(-.95,.61),(-.95,-.61),(-.59,-.96),(0,-1),(.59,-.96),(.95,-.61),(.95,.61)]],
        [[(-.87,1),(-.87,-1),(.89,-1)]],
        [[(0,1),(0,-1)],[(-.56,1),(.56,1)],[(-.56,-1),(.56,-1)]],
        [[(.89,.74),(.32,1),(-.41,.98),(-.89,.69),(-.82,.39),(.73,-.29),(.89,-.68),(.47,-.98),(-.3,-1),(-.87,-.77)]],
        [[(.89,1),(-.84,1),(-.84,-1),(.87,-1)],[(-.84,0),(.73,0)]],
        [[(-.91,1),(-.91,-.68),(-.46,-1),(.46,-1),(.91,-.68),(.91,1)]],
        [[(-.93,-1),(-.93,1),(0,-.33),(.93,1),(.93,-1)]],
    ]
    for j,glyph in enumerate(alphabet):
        with k.at(yaw=45*j-70), k.shade(.91):
            for line in glyph:
                pts=[]
                for x,z in line:
                    a=x*.295
                    h=.864*z
                    r=sqrt((R+.12)**2-h*h)
                    pts.append((r*sin(a),-r*cos(a),h))
                k.tube('clock-face',pts,.071,n=k.pick(5,5,3))


def globe(k):
    # Great circles intersect the spindle. Clear space at either pole for the bearings.
    n=k.pick(36,22,14)
    for j in range(k.pick(8,7,5)):
        a=pi*j/k.pick(8,7,5)
        k.tube(I,[(R*sin(t)*cos(a),R*sin(t)*sin(a),R*cos(t))
                  for t in np.linspace(0,2*pi,n,endpoint=False)],k.pick(.041,.053,.079),n=4,closed=True)
    for z in (-1.77,-1.06,1.06,1.77):
        if k.lod==2 and abs(z)>1.3: continue
        r=sqrt(R*R-z*z)
        k.tube(I,[(x,y,z) for x,y in circle(r,n)],.059,n=4,closed=True)
    if k.lod<2:
        for z in (-.91,.91):
            r=sqrt(R*R-z*z)
            k.tube(I,[(x,y,z) for x,y in circle(r,n)],.061,n=5,closed=True)
    letters(k)


def barrel(k):
    # The street roof is interrupted by the corner, running on both sides of it.
    for a,b in [(-8.29,-3.96),(3.95,17.46)]:
        steps=k.pick(15,9,5)
        curve=[(3.91*sin(t),16.56+2.61*cos(t)) for t in np.linspace(-pi/2,pi/2,steps+1)]
        # Patinated metal-backed glazing. A curtain wall would invent lit office floors here.
        with k.tint('#558986'): k.extrude('iron-painted',curve,(a,b),skip='')
        k.box('lead',(-3.96,3.96),(a-.179,b+.179),(16.34,16.75))
        if k.lod==2: continue
        for y in np.linspace(a,b,1+round((b-a)/1.48)):
            k.tube('copper-green',[(x,y,z) for x,z in curve],.084,n=5)
        if not k.lod:
            if a<0:
                # The little raised light which breaks the southern arch of the glazing.
                with k.tint('#3e6866'):
                    k.box('iron-painted',(-.69,.69),(a+.06,a+1.417),(18.874,19.818))
                k.box('lead',(-.767,.767),(a-.07,a+1.475),(19.738,19.882))
                for x in (-.683,.683):
                    k.box('copper-green',(x-.051,x+.051),(a-.02,a+.118),(18.96,19.808))
            for y in (a-.041,b+.041):
                for x in np.arange(-3.2,3.3,.8):
                    z=16.56+2.592*sqrt(1-(x/3.91)**2)
                    k.tube('lead',[(x,y,16.601),(x,y,z)],.036,n=5)
                k.tube('lead',[(-3.82,y,17.18),(3.82,y,17.18)],.045,n=5)
        for x in (-3.79,3.79):
            k.box(S,(x-.27,x+.27),(a,b),(16.16,17.33))


def orders(k):
    # Ring of round windows above the peristyle, capped in lead.
    n=k.pick(48,24,12)
    k.lathe(S,[(2.37,29.28),(2.55,30.16),(2.55,32.49),(2.78,32.71),(2.78,32.98)],n=n)
    k.lathe('lead',[(2.47,33),(2.04,33.24),(1.97,33.59),(1.62,33.79),
                            (1.54,34.02),(1.19,34.22),(1.18,34.45),(.1,34.51)],n=n)
    if k.lod==2: return
    for r,z in ((2.56,31.96),(2.64,32.24),(2.93,32.77),(1.84,33.52),(1.45,33.97)):
        k.lathe(S if z<33 else 'lead',[(r-.32,z-.12),(r+.036,z),(r+.036,z+.107),(r-.29,z+.13)],n=n)
    for j in range(12):
        with k.at(yaw=j*30):
            with k.at(y=-2.562):
                k.plate('glass-window',circle(.411,k.pick(16,8,6),0,31.51),y=-.086,win=479+j*37)
                k.trim(S,circle(.418,k.pick(16,8,6),0,31.51),[(0,.06),(0,.195),(.109,.205),(.156,-.22)],closed=True)
                if not k.lod:
                    for x in (-.592,.592):
                        k.box(S,(x-.067,x+.067),(-.154,.24),(29.34,32.49))
                        for z in (30.41,31.13,31.89):
                            k.ball(D,.116,x,-.113,z,n=6)
    for j in range(8):
        a=45*j
        with k.at(yaw=a):
            k.lathe('lead',[(.152,34.38),(.136,34.59),(.176,34.83),(.073,34.91)],0,-1.081,n=6)
            if not k.lod:
                for sign in (-1,1):
                    k.tube(G,[(.155*sign,-1.246,34.398),(.147*sign,-1.289,34.678),
                              (.085*sign,-1.14,34.866)],.068,n=6)
                k.ball(G,.153,0,-1.178,34.964,n=8,squash=1.36)
            k.ball('lead',.149,0,-1.073,35.006,n=8)
            for s in [-1,1]:
                k.tube(G,[(.075*s,-1.07,34.836),(.246*s,-1.27,34.953),
                          (.31*s,-1.36,35.251),(.264*s,-1.46,35.465)],.064,n=6)


def face(k):
    if k.lod==2: return
    # Paired orders frame a dark half-dome with an urn in front.
    for sign in [-1,1]:
        x=1.392*sign
        k.box(S,(x-.24,x+.24),(-2.48,-1.38),(21.07,27.63))
    with k.at(y=-2.52):
        niche=arch(2.19,4.42,z=22.57,n=k.pick(8,3,2))
        with k.soot(.65): k.plate(D,niche,y=-.057)
        k.trim(S,niche[1:]+niche[:1],[(0,.049),(0,.26),(.162,.26),(.243,-.39)])
        k.lathe(S,[(.417,22.52),(.417,22.84),(.182,23.15),(.416,23.53),(.413,23.91),(.13,24.21),
                   (.371,24.37),(.389,24.49),(.089,24.71),(.01,24.91)],0,-.541,n=k.pick(16,8,6))
        k.box(S,(-.55,.55),(-1.09,.13),(21.07,22.584))
        if not k.lod:
            k.box(S,(-1.119,1.119),(-.334,.056),(25.782,25.919))
            for a in np.linspace(.14,pi-.14,11):
                k.tube(S,[(.25*cos(a),-.11,25.897+.25*sin(a)),
                          (1.06*cos(a),-.144,25.897+1.06*sin(a))],.032,n=5)
            k.ball(S,.246,0,-.128,25.971,n=8,squash=.78)
    for z in (21.06,22.2,27.13):
        k.box(S,(-1.57,1.57),(-3.85,-2.09),(z,z+.273))
    k.box(S,(-1.31,1.31),(-3.57,-2.07),(21.07,21.61))
    for i in k.bays(9,.282,-1.269):
        k.lathe(S,[(.106,21.54),(.101,21.78),(.049,21.99),(.109,22.27)],0,-3.56,n=k.pick(7,4,4))
    for x in (-3.51,3.51):
        k.box(S,(x-.59,x+.59),(-4.14,-2.96),(21.067,22.17))
    if not k.lod:
        with k.at(y=-4.21):
            k.plate(D,circle(.77,22,0,19.18),y=-.125)
            k.trim(S,circle(.745,24,0,19.19),[(0,.12),(.021,.426),(.148,.39),(.21,-.011)],closed=True)
            k.plate(S,circle(.623,26,0,19.21),y=-.168)
            k.ball(S,.511,0,-.114,19.16,n=14,squash=1.25)
            for s in (-1,1):
                # Scrolls, the two garlands and the crest above the shield.
                k.tube(S,[(.06*s,-.31,17.74),(.29*s,-.407,17.93),(.313*s,-.39,18.16),
                          (.89*s,-.38,18.48),(1.062*s,-.311,19.61),(.82*s,-.32,20.02),
                          (.367*s,-.32,20.12)],.118,n=7)
                k.ball(S,.252,.37*s,-.408,20.14,n=10,squash=.68)
                k.tube(S,[(.32*s,-.31,19.91),(.811*s,-.365,20.26),(1.396*s,-.388,20.143),
                          (1.581*s,-.376,20.38),(1.502*s,-.28,20.527)],.116,n=7)
                for t in range(5):
                    k.ball(S,.138,s*(.91+.051*t),-.424,18.56+.285*t,n=8)
            k.lathe(S,[(.424,20.23),(.316,20.68),(.412,21),(.149,21.33)],0,-.289,n=9)
        for x in (-2.2,2.2):
            k.tube(I,[(x,-3.41,21.06),(x,-3.41,24.34)],.041,n=6)
            k.ball('clock-face',.145,x,-3.41,24.35,n=8,squash=1.42)


def guardians(k):
    # Corner brackets, then the lion at the end of each parapet.
    if k.lod==2: return
    for z,h,r in [(27.23,.18,4.37),(27.83,.14,4.54),(28.34,.17,4.21),(29.34,.13,4.13)]:
        k.box(S,(2.4,r),(2.36,r),(z,z+h))
    with k.at(3.51,3.51,29.49,yaw=135):
        k.box(S,(-.31,.31),(-.67,.54),(-.15,.17))
        k.ball(S,.36,0,.08,.323,n=8,squash=.78)
        k.ball(S,.282,0,-.314,.569,n=8,squash=1.33)
        k.ball(S,.217,0,-.542,.783,n=8)
        if not k.lod:
            k.ball(S,.112,0,-.716,.727,n=7)
            for s in (-1,1):
                k.tube(S,[(.18*s,-.368,.487),(.185*s,-.541,.23),(.188*s,-.78,.197)],.099,n=6)
                k.ball(S,.081,.129*s,-.526,.947,n=6)
    if k.lod: return
    # Robed figures are seated over the four diagonal plinths.
    with k.at(3.802,3.802,21.69,yaw=135):
        k.lathe(S,[(.51,0),(.45,.42),(.25,.81),(.387,1.153),(.239,1.241),(.123,1.41)],n=10)
        k.ball(S,.19,0,-.064,1.523,n=10,squash=1.23)
        for s in (-1,1):
            k.tube(S,[(.239*s,0,1.087),(.337*s,-.24,.858),(.29*s,-.493,.93)],.096,n=7)
            k.tube(S,[(.18*s,-.219,.65),(.19*s,-.62,.477),(.227*s,-.869,-.37)],.172,n=7)
            k.ball(S,.146,.215*s,-.97,-.355,n=8)


def terrace(k):
    # The upper balustrade is circular between the square corner projections.
    n=k.pick(48,24,12)
    if k.lod==2: return
    for z,r in [(27.13,4.11),(27.51,4.33),(27.91,4.46),(28.273,4.149),(29.256,4.051)]:
        k.lathe(S,[(r-.57,z-.08),(r+.085,z+.08),(r+.085,z+.181),(r-.39,z+.187)],n=n)
    if k.lod: return
    for j in range(68):
        with k.at(yaw=360*j/68):
            k.lathe(S,[(.103,28.39),(.086,28.63),(.115,28.83),(.051,29.07),(.112,29.36)],0,3.966,n=6)
            k.box(S,(-.067,.067),(4.023,4.356),(27.645,27.96))
    for j in range(4):
        with k.at(yaw=90*j):
            for side in (-1,1):
                with k.at(side*1.648,-2.246,29.44,yaw=side*30):
                    k.box(S,(-.187,.187),(-.678,.68),(-.166,1.158))
                    k.tube(S,[(0,-.804,.58),(0,-.88,.87),(0,-.99,1.127),(0,-.84,1.386),
                              (0,-.585,1.428),(0,-.381,1.326)],.145,n=7)
                    k.ball(S,.218,0,-.726,1.191,n=10)
                    k.tube(S,[(0,-.74,.37),(0,-.58,1.24),(0,-.16,1.48),(0,.71,2.1)],.158,n=8)


def stage(k):
    with k.label('square stage'):
        # Internal walls under the stone stage and barrel. The outer wall
        # of the foyer, including all its street doors, is built by the tile.
        k.box('stone-dark',(-3.51,3.21),(-8.21,17.31),(-2.1,16.63),skip='bottom')
        k.box(S,(-4.16,4.16),(-4.2,4.2),(14.21,20.63))
        k.box(S,(-4.59,4.59),(-4.62,4.62),(20.42,21.14))
        if k.lod<2:
            k.entablature(S,rect(8.32,8.4,0,-4.2),19.7,1.28,.68)
            for z in np.arange(15.45,19.76,.48):
                k.sweep(D,rect(8.32,8.4,0,-4.2),[(0,0),(.053,.012),(.053,.047),(0,.067)],z)
    with k.label('peristyle'):
        k.lathe(S,[(2.46,20.98),(2.46,30.18)],n=k.pick(48,24,12))
        k.lathe(S,[(3.72,27.27),(4.28,27.72),(4.28,28.31),(3.83,28.67),(3.83,29.36)],n=k.pick(48,24,12))
        orders(k)
        terrace(k)
        for j in range(4):
            with k.at(yaw=90*j):
                face(k)
                guardians(k)
                for x,y in [(3.67,3.67),(3.16,3.05),(-1.27,3.38),(1.27,3.38)]:
                    if k.lod==2:
                        k.lathe(S,[(.331,21),(.331,27.88)],x,y,n=5)
                    else: k.column(S,6.58,.26,x,y,21.07,order='corinthian')
                k.box(S,(2.47,4.15),(2.47,4.15),(27.41,29.42))
        k.tube(I,[(0,0,33.48),(0,0,39.09)],.142,n=8)
    with k.label('orb'), k.at(z=37.026), k.node('coliseum','globe'):
        globe(k)


def build(k):
    with k.at(yaw=3.65):
        stage(k)
        with k.label('glass roof'): barrel(k)
        for j in range(4):
            with k.at(yaw=90*j):
                k.flood(0,-4.36,21.43,(0,-2,27),2910,3560)
                k.flood(0,-3.61,29.68,(0,-1,36),3220,2450)
                k.flood(0,-4.56,17.26,(0,-3.65,21.61),3070,1080)


export(site,build,'The surveyed street frontage remains in place. Globe revolves about the vertical axle. '
       '[exempt laser: the laser misses the open iron globe and its bracket. '
       'The mapped top is 55.3 m OD and the stone cap is at 49.2 m OD]')
