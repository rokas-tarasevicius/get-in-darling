"""Piccadilly Circus, London W1. Centred on the Shaftesbury Memorial.

OSGB 529557.7 180645.8. OS map frame in metres, zero at 20.15 OD.
Measurements from the 1 m laser and OSM outlines, checked on the 2014
Diego Delso set, 2016 view from the Criterion and May 2020 lockdown photos.
w583928480 is the 5 m octagonal basin. The steps spread to 12.6 m across
the corners. Rim of the upper basin at 4.56 m in the DSM. The scan misses
the aluminium figure. From its proportions the foot is at 7.16, wings 9.6.
Shopfronts from June 2026 Mapillary panoramas. The Pavilion is shown without
its temporary scaffolding, and the screen is left for the game.
w153661809 on the corner of Glasshouse Street and Shaftesbury Avenue.
44.62 x 17.56 m Piccadilly Lights display, foot 6.62, head 24.18.
w369245408 London Pavilion. Straight front 37.45 m, corners 2.1 m radius,
long sides 42 / 46.6 m. Main cornice 18.10, attic 21.85, ridge 25.9.
w290406000 includes the Café Royal. County Fire Office front 18.49 m,
three 6.16 m bays. Gallery 8.46, cornice 21.22, parapet 26, dome tip 33.4.
"""
from lib import *

FOUNTAIN,LIGHTS,PAVILION,COUNTY='w583928480','w153661809','w369245408','w290406000'
# The rooms over Air Street (w290413919).
ROOMS=[(529428.8, 180662.8),(529427.2, 180662.0),(529427.0, 180661.8),(529429.3, 180656.6),(529430.8, 180651.9),(529435.2, 180652.6),(529436.1, 180653.0),(529436.2, 180653.3),(529435.0, 180655.9),(529431.5, 180663.2)]
site=Site('piccadilly-circus','Piccadilly Circus',529557.7,180645.8,
          replaces=[FOUNTAIN,LIGHTS,PAVILION,'w1455280500',COUNTY,ROOMS],radius=156)
PORT,BATH,DARK,IRON,PAINT='stone-portland','stone-bath','stone-dark','iron-black','paint'
GLASS,SHOP,SLATE='glass-window','glass-shop','slate'
Z=-3.4


def start(id,point):
    ring=site.outline(id)
    index=np.argmin(np.linalg.norm(ring-point,axis=1))
    return np.roll(ring,-index,axis=0)


def band(k,mat,path,z,h,d,closed=True):
    # The small return behind the wall lets the same profile go round curved corners.
    if k.lod==2 and h<1.12: return
    shape=[(-.05,0),(d,0),(d,h),(-.05,h)]
    if not k.lod:
        shape=[(-.05,0),(.44*d,0),(.48*d,h*.22),(.87*d,.53*h),
               (d,.65*h),(d,h),(-.05,h)]
    k.sweep(mat,path,shape,z,closed)


def strip(k,mat,w,z,h,d):
    band(k,mat,[(-w/2,0),(w/2,0)],z,h,d,False)


def face(k,mat,w,bottom,top,openings):
    if k.lod<2:
        k.wall(mat,rect(w,top-bottom,0,bottom),openings)
    else:
        k.plate(mat,rect(w,top-bottom,0,bottom))
        for o in openings:
            k.plate(o.fill,rect(o.w,o.h,o.x,o.z),y=-.157,win=k.random.randrange(150))


def window(k,z,w,h,x=0,style='flat',rise=None,shop=False):
    return Window(x,z,w,h,style,rise,fill=SHOP if shop else GLASS,
                  frame=IRON if shop else PORT,reveal=.228,
                  bars=(3,2) if shop else (2,3),bar=.058 if shop else .042)


def shopfront(k,width,sill,stone):
    # Frames continue below the adjacent paving on the crossfall.
    if k.lod: return
    k.box(DARK,(-width/2,width/2),(-.112,.239),(Z,sill+.192))
    for s in [-1,1]:
        x=width*.264*s
        k.box(IRON,(x-.051,x+.051),(-.043,.221),(sill+.176,sill+2.847))
        k.box('aluminium',(x-.085,x+.085),(-.083,.245),(sill+2.738,sill+2.921))
        k.tube('gilt',[(s*.146,.169,sill+.885),(s*.146,.09,sill+.928),
                       (s*.146,.09,sill+1.504),(s*.146,.169,sill+1.54)],.021)
    k.box(IRON,(-width/2,width/2),(-.155,.227),(sill+2.864,sill+3.297))
    k.box(stone,(-width/2-.063,width/2+.063),(-.241,.076),(sill+3.301,sill+3.391))


def stroke(k,mat,pts,y,r):
    k.tube(mat,[(x,y,z) for x,z in pts],r,n=5)


def chemist(k):
    # June 2026. The double-height glass runs unbroken behind the blue oval.
    with k.tint('#0b2762'):
        k.extrude(PAINT,[(1.712*x,.948*y+4.831) for x,y in circle(1,32)],(-.373,-.053),skip='',bevel=.061)
    with k.tint('#344daf'):
        k.text(PAINT,'pharmacy',-3.684,4.56,.424,.159,-.061)
        k.text(PAINT,'beauty',3.624,4.56,.424,.159,-.061)
    with k.at(0,-.401,4.759,roll=-11):
        def ink(points,width=.044):
            stroke(k,'clock-face',[(x+.455*z,z) for x,z in points],0,width)
        ink([(-1.337,-.192),(-1.32,-.286),(-1.173,-.303),(-1.029,-.246),(-.861,.019),(-.72,.454)])
        ink([(-1.203,.159),(-1.213,.274),(-1.083,.449),(-.882,.53),(-.595,.522),
             (-.488,.436),(-.497,.327),(-.593,.217),(-.829,.1),(-.647,.074),(-.551,-.023),
             (-.583,-.208),(-.748,-.291),(-.991,-.303),(-1.112,-.197),(-1.114,-.134)])
        for cx in [-.266,.153]:
            ink([(cx+.152*cos(t),-.036+.237*sin(t)) for t in np.linspace(0,2*pi,15)])
        ink([(.617,.481),(.429,-.129),(.459,-.209),(.621,-.19),(.781,-.044)])
        ink([(.98,.211),(.836,.203),(.766,.086),(.813,.024),(.976,-.026),(.95,-.184),
             (.856,-.237),(.716,-.201),(.677,-.123)])
        ink([(-.479,.447),(.152,.411),(.937,.389)],.053)
        ink([(-.443,-.319),(.086,-.287),(.866,-.31)],.058)
    with k.tint('#258259'):
        k.box(PAINT,(-5.941,-5.839),(-.736,.013),(4.647,4.809))
        k.box(PAINT,(-5.951,-5.823),(-.598,-.392),(4.396,5.056))


def chocolatier(k,w):
    with k.tint('#29251d'):
        k.box(PAINT,(-w/2+.161,w/2-.161),(-.238,.164),(3.291,3.895))
    if k.lod: return
    with k.shade(.93), k.at(0,-.281,3.512):
        def pen(pts):
            stroke(k,'gilt',[(x+.49*z,z) for x,z in pts],0,.021)
        pen([(-.676,.167),(-.721,.231),(-.673,.311),(-.546,.314),(-.472,.246),(-.48,.111),
             (-.58,-.057),(-.706,-.096),(-.771,-.025),(-.704,.018),(-.412,-.063),(-.274,.006)])
        pen([(-.299,.16),(-.336,.02),(-.286,-.018),(-.178,.019),(-.153,.147),(-.188,0),
             (-.092,.145),(-.007,.152),(-.026,.006),(.082,.037)])
        pen([(.294,.111),(.237,.171),(.146,.15),(.085,.029),(.132,-.021),(.231,.003),
             (.334,.313),(.272,.025),(.323,.001),(.414,.051),(.493,.263),(.444,.028),(.531,.027)])
        pen([(.392,.187),(.561,.187)])
        k.ball('gilt',.028,-.188,0,.249,6)
        for z in (3.302,3.891):
            k.box('gilt',(-w/2+.14,w/2-.14),(-.261,-.228),(z-3.524,z-3.501))


def west_shops(k,length):
    split=10.326
    with k.at(0,-.447):
        with k.tint('#27232a'):
            k.box(PAINT,(0,split),(-.246,.134),(4.761,6.347))
            k.box(PAINT,(0,split),(-.063,.14),(Z,4.765))
        if k.lod<2:
            k.text('clock-face','THE',split/2+.173,5.668,.426,.034,-.252)
            k.text('clock-face','VENUE',split/2,5.065,.478,.034,-.252)
            for x in (1.885,4.964,8.036):
                k.box(IRON,(x-.045,x+.045),(-.173,-.032),(Z,3.761))
            k.box(IRON,(1.826,8.09),(-.17,-.053),(3.669,3.762))
        with k.at((length+split)*.5):
            w=length-split
            k.plate(SHOP,rect(w,6.293-Z,0,Z),y=-.026)
            with k.tint('#7d9999'):
                k.box(PAINT,(-w/2,w/2),(-.095,.03),(3.372,6.425))
            if k.lod<2:
                for x in np.linspace(-w/2,w/2,9):
                    k.box(IRON,(x-.027,x+.027),(-.144,.116),(Z,6.41))
                k.box(IRON,(-2.73,2.73),(-.309,.017),(3.161,3.433))
                k.box(DARK,(-w/2,w/2),(-.176,.022),(Z,.623))
                chemist(k)


def lights(k):
    ring=start(LIGHTS,(-36.41,62.29))
    # A least squares circle through the seven map vertices at the bend.
    # Tangents bearing -21.61 and 67.20 meet a radius of 11.28 m.
    centre=np.array([-6.905,49.29])
    arc=np.radians(np.linspace(-111.61,-22.8,k.pick(32,16,6)+1))
    normals=np.column_stack([np.cos(arc),np.sin(arc)])
    tangent=np.column_stack([-normals[:,1],normals[:,0]])
    corner=centre+11.63*normals
    after=44.62-24.036-sum(np.linalg.norm(np.diff(corner,axis=0),axis=1))
    path=np.vstack([corner[0]-24.036*tangent[0],corner,corner[-1]+after*tangent[-1]])
    outward=np.vstack([normals[0],normals,normals[-1]])
    # Back of the block was a building site when flown. The board survived.
    k.prism('brick-stock',ring,(-13.5,14.62))
    with k.soot(.54):
        k.prism('concrete-board',np.vstack((path-outward*.165,(path-outward*3.59)[::-1])),
                (6.41,24.42),skip='')
    k.grid('screen',[np.column_stack((path,np.full(len(path),z))) for z in (6.62,24.18)])
    if k.lod<2:
        for z in (6.418,24.16):
            k.sweep(IRON,path,[(-.29,0),(.045,0),(.045,.231),(-.29,.231)],z,closed=False)
        for x,y in path[::len(path)-1]:
            k.box(IRON,(x-.094,x+.094),(y-.085,y+.085),(6.415,24.388))
    # Broad sheet glass on the west side, stone fanlights on the bend.
    edge=np.vstack([ring[2],ring[5:13]])
    for j,(a,b) in enumerate(zip(edge,edge[1:])):
        w=np.linalg.norm(b-a)
        with k.on(a,b):
            if j==0:
                west_shops(k,w)
                continue
            count=max(1,round(w/3.962))
            for i in k.bays(count,w/count):
                with k.at(0,-.472):
                    span=w/count
                    shopfront(k,span-.414,.37,PORT)
                    face(k,PORT,span,Z,6.479,[window(k,-.34,span-.42,4.223,shop=True),
                         window(k,4.144,span-.53,1.924,style='segment',rise=1.23)])
                    if k.lod<2: chocolatier(k,span)
                    if not k.lod:
                        k.trim(PORT,arch(span-.541,1.924,'segment',1.23,n=9,z=4.144)[2:],
                               [(0,0),(0,.217),(.106,.24),(.166,.128),(.21,0)])
                        for side in [-1,1]:
                            x=side*(span/2-.114)
                            k.box(PORT,(x-.119,x+.119),(-.292,.109),(Z,6.411))
                            k.box(DARK,(x-.152,x+.152),(-.316,.128),(Z,.786))
    band(k,PORT,edge[1:],3.863,.248,.733,False)
    band(k,IRON,edge,6.194,.296,.783,False)
    if k.lod<2:
        # Stack of bays on the return to Shaftesbury Avenue beyond the panel.
        a,b=ring[11],ring[12]
        with k.on(a,b):
            w=np.linalg.norm(b-a)
            k.box(PORT,(.09,w),(-.225,4.677),(6.337,22.96))
            for j in k.bays(4,w/4):
                for z in (7.321,11.343,15.365,19.367):
                    k.plate(GLASS,rect(1.695,2.784,0,z),y=-.337,win=j*123+int(z))
                    if not k.lod:
                        k.trim(PORT,rect(1.695,2.784,0,z),[(0,.342),(0,.494),(.16,.529),(.17,.15)],closed=True)
                        k.box(PORT,(-.043,.043),(-.436,-.291),(z,z+2.783))
            for z in (10.398,18.237,22.376):
                k.box(PORT,(.043,w),(-.573,2.621),(z,z+.42))
            k.box(SLATE,(.023,w),(-.043,4.688),(22.906,23.15))


def parapet(k,w,z,deep):
    k.box(IRON,(-w/2,w/2),(-deep,-deep+.069),(z+.757,z+.83))
    if k.lod:
        k.plate(IRON,rect(w,.33,0,z+.32),y=-deep)
        return
    for x in np.linspace(-w/2,w/2,round(w/.183)):
        k.box(IRON,(x-.023,x+.023),(-deep,-deep+.055),(z,z+.77))
    k.box(IRON,(-w/2,w/2),(-deep,-deep+.057),(z+.15,z+.208))


def dies(k,mat,w,z,depth):
    count=max(1,round(w/.51))
    for j in range(count):
        x=(j+.5)*w/count-w/2
        k.box(mat,(x-.113,x+.113),(-depth,.03),(z,z+.269),skip='back')


def pavilion_bay(k,pitch,middle,front):
    if k.lod==2: return
    shopfront(k,2.73,-.169 if front else -.28,BATH)
    with k.soot(.8):
        for x in (-pitch/2+.16,pitch/2-.16):
            k.box(BATH,(x-.152,x+.152),(-.249,.032),(6.43,16.925))
        if not middle:
            k.plate(GLASS,circle(.516,k.pick(14,8,5),0,12.317),y=-.108,win=k.random.randrange(232))
            k.trim(BATH,arch(pitch-.465,2.09,'round',n=k.pick(9,4,1),z=11.392)[2:],
                   [(0,0),(0,.312),(.156,.396),(.234,.396),(.235,0)] if not k.lod
                   else [(0,0),(0,.3),(.23,.3),(.23,0)])
    if k.lod: return
    strip(k,BATH,pitch,6.497,.165,.686)
    parapet(k,pitch,6.654,.566)
    dies(k,BATH,pitch,17.355,.845)
    k.trim(BATH,arch(2.73,6.04,n=9,z=-.65)[1:]+[(-1.365,-.65)],
           [(0,0),(0,.108),(.092,.108),(.149,.213),(.191,.213),(.195,0)])
    strip(k,BATH,pitch,3.391,.204,.375)
    if not middle:
        k.trim(BATH,circle(.512,16,0,12.317),[(0,0),(0,.249),(.073,.275),(.166,.18),(.233,.17),(.25,0)],closed=True)
        for z,w,h in [(7.107,1.797,3.542),(14.365,1.166,1.739)]:
            k.trim(BATH,rect(w,h,0,z),[(0,0),(0,.159),(.133,.146),(.181,.225),(.252,.23),(.257,0)],closed=True)
            strip(k,BATH,w+.65,z-.215,.203,.353)
        strip(k,BATH,2.724,10.796,.419,.393)
        strip(k,BATH,2.974,11.197,.201,.493)
        for s in [-1,1]:
            x=1.269*s
            k.box(BATH,(x-.151,x+.151),(-.264,.04),(7.07,10.914))
            k.box(BATH,(x-.199,x+.199),(-.346,.068),(10.411,10.756))
            k.ball(BATH,.143,x,-.313,10.576,n=7)
        k.box(BATH,(-.18,.18),(-.485,.047),(13.181,13.694))
    else:
        k.trim(BATH,arch(2.227,7.61,n=10,z=7.11)[1:]+[(-1.114,7.11)],
               [(0,0),(0,.22),(.142,.226),(.221,.381),(.352,.396),(.387,0)])
        strip(k,BATH,2.86,11.026,.384,.468)
        for z in (9.974,10.87,12.886):
            k.box(PORT,(-1.1,1.1),(.06,.182),(z,z+.116))
    k.trim(BATH,rect(pitch-.571,1.914,0,18.713),[(0,0),(0,.075),(.155,.11),(.159,0)],closed=True)
    for z in np.arange(18.61,20.94,.437):
        k.box(BATH,(pitch/2-.292,pitch/2+.241),(-.168,.02),(z,z+.349))
    # Round dormers are let into the mansard rather than painted on.
    if not middle:
        with k.at(0,.397,23.445,tilt=15):
            k.extrude(SLATE,circle(.796,18),(-.107,.906),skip='')
            k.plate(GLASS,circle(.562,16),y=-.145,win=k.random.randrange(161))
            k.trim(PORT,circle(.557,16),[(0,.128),(0,.244),(.085,.296),(.153,.278),(.157,.1)],closed=True)
    if front:
        k.flood(0,-.723,6.965,(0,0,14.75),2980,973)


def pavilion_front(k):
    if k.lod==2: return
    for x in (-6.09,-2.048,2.048,6.09):
        k.box(BATH,(x-.671,x+.671),(-1.616,-.21),(5.911,7.194))
        k.box(BATH,(x-.662,x+.662),(-1.616,-.216),(16.163,16.534))
        if k.lod: continue
        k.lathe(BATH,[(.541,7.141),(.584,7.236),(.473,7.437),(.41,7.571)],x,-.93,n=16)
        k.lathe(BATH,[(.403,15.487),(.514,15.532),(.457,15.79),(.616,16.11),(.645,16.274)],x,-.93,n=16)
        for j in range(12):
            a=j*pi/6
            k.tube(BATH,[(x+.456*cos(a),-.93+.456*sin(a),7.405),
                          (x+.412*cos(a),-.93+.412*sin(a),15.568)],.035,5)
            k.ball(BATH,.142,x+.529*cos(a),-.93+.529*sin(a),16.021,7,1.671)
    k.trim(BATH,[(-7.347,18.082),(0,20.93),(7.347,18.082)],[(0,0),(0,.342),(.253,.412),(.365,.297),(.372,0)],y=-1.677)
    with k.at(0,-1.663):
        strip(k,BATH,14.603,17.783,.376,.49)
        with k.soot(.68):
            k.plate(BATH,[(-5.275,18.422),(5.275,18.422),(0,20.464)],y=-.13)
        if not k.lod:
            with k.at(0,-.144,19.146):
                k.trim(BATH,circle(.476,18),[(0,0),(0,.123),(.093,.184),(.183,0)],closed=True)
                k.text(PORT,'P',0,-.234,.541,.095,-.014)
                for sign in [-1,1]:
                    for j in range(5):
                        k.ball(BATH,.135,.886*sign+j*.338*sign,-.048,-.024-.062*j,8,1.7-.18*j)
        k.text(PORT,'LONDON PAVILION',0,16.925,.478,.088,-.021)
    if k.lod: return
    for j in (-1,0,1):
        with k.at(j*4.159,0):
            k.flood(0,-2.449,5.081,(0,-.311,15.032),3190,1275)
    for x in (-17.573,0,17.573):
        k.tube(IRON,[(x,.732,21.5),(x,.732,29.517)],.058)
        k.ball('gilt',.137,x,.732,29.483,n=8)
    k.box('clock-face',(-1.95,6.5),(-2.706,-2.429),(4.156,4.28))


def pavilion(k):
    r=start(PAVILION,(18.34,35.56))
    ring=np.vstack([r[:6],r[9:23]])
    for i,width in k.edges(ring):
        if width<8:
            k.plate(BATH,rect(width,21.82-Z,width/2,Z))
            continue
        count=9 if i==5 else (11 if width>44 else 10)
        pitch=width/count
        for j in k.bays(count,pitch):
            middle=i==5 and j in (3,4,5)
            openings=[window(k,-.65,2.73,6.04,style='round',shop=True)]
            if middle:
                openings.append(window(k,7.11,2.227,7.61,style='round'))
            else:
                openings += [window(k,7.11,1.797,3.537),window(k,14.37,1.166,1.72)]
            face(k,BATH,pitch,Z,21.82,openings)
            pavilion_bay(k,pitch,middle,i==5)
    if k.lod<2:
        with k.on(ring[0],ring[5]),k.at(1.46):
            k.plate(SHOP,rect(1.87,3.644,0,-.308),y=-.847)
            with k.tint('#8e2224'):
                k.box(PAINT,(-1.188,1.188),(-1.131,-.207),(3.28,4.079))
                k.text('clock-face','SOUVENIRS',0,3.578,.252,.044,-1.135)
    k.floor(BATH,ring,z=21.82)
    for z,h,d in [(5.817,.64,.675),(16.91,1.165,.861),(21.22,.69,.469)]:
        band(k,BATH,ring,z,h,d)
    inner=offset(ring,-1.675)
    k.loft(SLATE,[[(x,y,z) for x,y in rr] for rr,z in [(offset(ring,-.357),21.78),(inner,25.83)]])
    with k.on(ring[5],ring[6]),k.at(18.7):
        pavilion_front(k)
        k.box(IRON,(-2.027,6.552),(-2.684,.16),(4.133,4.524))
        k.box(BATH,(-6.89,6.89),(-1.64,.2),(16.427,18.114))
        k.extrude(BATH,[(-7.347,18.082),(7.347,18.082),(0,20.93)],(-1.74,.05),skip='')
        for x in (-6.09,-2.048,2.048,6.09):
            k.lathe(BATH,[(.562,6.32),(.562,7.132),(.45,7.2),(.411,15.775),(.6,16.269),(.6,16.53)],x,-.93,n=k.pick(14,8,5))


def clock(k):
    n=k.pick(36,16,8)
    k.plate('clock-face',circle(1.061,n),y=-.134)
    if k.lod==2: return
    k.trim(IRON,circle(1.046,n),[(0,.137),(0,.218),(.087,.239),(.138,.174),(.139,0)],closed=True)
    k.hands('county',.484,.74,y=-.142,gap=.071)
    if not k.lod:
        k.trim(PORT,circle(1.184,n),[(0,0),(0,.19),(.103,.254),(.162,.224),(.193,0)],closed=True)
        for i,numeral in enumerate(('XII','I','II','III','IIII','V','VI','VII','VIII','IX','X','XI')):
            with k.at(roll=30*i),k.at(z=.836): k.numeral(IRON,numeral,.246,.023,-.137,.132)


def fire_bay(k,w,side):
    if k.lod==2: return
    k.box(PORT,(-1.731,1.731),(-.696,.031),(8.914,9.227))
    parapet(k,3.321,9.217,.608)
    k.trim(PORT,arch(3.54,1.223,'segment',.776,n=k.pick(9,3,1),z=15.943)[2:],
           [(0,0),(0,.541),(.255,.616),(.348,.44),(.348,0)])
    if not side:
        k.flood(0,2.86,7.981,(-2.023,.974,3.153),2850,1474)
        k.flood(0,-2.783,1.313,(0,0,6.25),3160,1568)
        k.flood(0,-1.576,9.392,(0,.36,18.6),3410,1471)
        with k.at(0,4.275):
            k.plate(SHOP,rect(3.81,5.663,0,.999),y=-.032)
            for x in [-1.931,-.935,0,.935,1.931]:
                k.box(IRON,(x-.064,x+.064),(-.137,.22),(1.026,6.698))
    if k.lod: return
    dies(k,PORT,w,20.629,.782)
    if not side:
        # Radiating voussoirs, varying in width across the arch head.
        for i in range(17):
            u=pi*i/17+.007
            v=pi*(i+1)/17-.007
            a,b=2.366,2.937 if i!=8 else 3.032
            pts=[(r*cos(t),5.2485+r*sin(t)) for r,t in [(a,u),(b,u),(b,v),(a,v)]]
            k.extrude(PORT,pts,(-.21 if i==8 else -.153,.01),bevel=.018)
        for j in range(11):
            z=.986+.382*j
            for s in [-1,1]:
                k.box(PORT,tuple(sorted([s*2.362,s*w*.5])),(-.138,.02),(z,z+.35),.01,skip='back')
        for z in [3.2,5.759,6.684]:
            k.box(IRON,(-1.949,1.949),(4.048,4.246),(z,z+.092))
        k.box('clock-face',(-.271,.271),(2.335,2.938),(8.231,8.375))
        for s in [-1,1]:
            k.box(DARK,(2.719*s-.358,2.719*s+.356),(-.191,1.549),(Z,1.486))
    for x in [-w/2+.546,w/2-.546]:
        k.box(PORT,(x-.381,x+.381),(-.198,.029),(8.429,20.185))
        for z in np.arange(8.633,19.95,.584):
            k.box(PORT,(x-.396,x+.396),(-.255,-.186),(z,z+.539),skip='back')
    for s in [-1,1]:
        k.box(IRON,(s*1.624-.035,s*1.624+.035),(-.611,0),(9.932,10.036))
        k.box(PORT,(s*1.268-.072,s*1.268+.072),(-.256,.092),(8.627,9.014))
    k.trim(PORT,arch(2.628,7.34,'segment',.57,n=9,z=9.185)[1:]+[(-1.314,9.185)],
           [(0,0),(0,.172),(.149,.229),(.196,.207),(.226,.344),(.307,.344),(.307,0)])
    for j in range(-3,4):
        if not j: continue
        k.box(PORT,(j*.325-.021,j*.325+.021),(.123,.227),(9.244,16.422-.061*j*j))
    for z in np.arange(9.602,15.934,.453):
        k.box(PORT,(-1.319,1.319),(.146,.197),(z,z+.041))
    k.extrude(PORT,[(-.147,16.279),(.147,16.279),(.244,17.062),(-.244,17.062)],(-.537,.032))
    k.trim(PORT,rect(2.427,1.505,0,17.571),[(0,0),(0,.201),(.166,.137),(.202,0)],closed=True)


def turret(k):
    # Lead cap at the change from the arch to Regent Street.
    k.loft(SLATE,[[(x,y,z) for x,y in rect(w,w)] for w,z in
                  [(6.924,25.574),(4.334,27.095),(3.735,29.834),(3.82,30.147),(2.449,31.651)]])
    k.lathe(PORT,[(.477,31.441),(.386,32.048),(.559,32.604),(.275,32.944),(0,33.432)],n=8)


def hotel_bay(k,w,grand,arched=False):
    if k.lod: return
    dies(k,PORT,w,20.426,.622)
    if not arched: strip(k,PORT,w,4.079,.303,.285)
    strip(k,PORT,w,8.706,.188,.256)
    for z in [9.095,13.036,16.978,22.209]:
        strip(k,PORT,1.939,z-.129,.167,.239)
    if grand:
        k.box(PORT,(w/2-.342,w/2+.266),(-.284,.098),(8.042,20.159))
        k.box(PORT,(w/2-.42,w/2+.342),(-.382,.152),(19.445,20.228))
        k.box(IRON,(-w/2,w/2),(-.516,.04),(8.891,9.097))
        parapet(k,w,9.078,.473)
        with k.at(0,.795,26.235):
            k.box(PORT,(-.858,.858),(-.84,1.32),(0,1.408))
            k.plate(GLASS,rect(1.177,1.146,0,.075),y=-.903,win=k.random.randrange(153))
            k.extrude(PORT,[(-.991,1.36),(.991,1.36),(0,1.888)],(-1.041,1.53),skip='')


# Air Street runs through the block under its first two bays. Plan corners of the way through, from the map's rooms above it (w290413919): to the
# Quadrant (west, east) and to the north (east, west). The street lies at 1.35, the rooms begin at 6.75.
SOUTH=[(-126.9,6.1),(-121.55,7.25)]
NORTH=[(-126.2,17.4),(-130.55,16.25)]
CROWN=6.68


def air_street(k):
    for a,b in [(SOUTH[0],NORTH[1]),(NORTH[0],SOUTH[1])]:
        with k.on(a,b):
            w=float(np.hypot(b[0]-a[0],b[1]-a[1]))
            k.plate(PORT,rect(w,CROWN+.05-Z,w/2,Z))
            if k.lod: continue
            for z,h,d in [(1.2,.5,.05),(4.55,.24,.12)]: k.box(PORT,(.05,w-.05),(-d,.02),(z,z+h),skip='back')
    k.floor(PORT,[*SOUTH,*NORTH],z=CROWN+.04,down=True)


def street_arch(k,w,front):
    # One wide arch, open right through, and the hotel's windows above it.
    x,o,rise=(3.76,5.3,1.95) if front else (4.52,4.4,1.75)
    hole=arch(o,CROWN-Z-.02,'segment',rise,n=k.pick(14,7,2),x=x,z=Z+.02)
    k.extrude(PORT,rect(w,8.45-Z,w/2,Z),(0,.55),[hole],skip=k.pick('','','back'))
    if k.lod<2:
        k.trim(PORT,hole[1:]+hole[:1],[(0,0),(0,.1),(.5,.14),(.56,.09),(.56,0)])
        k.box(PORT,(x-.31,x+.31),(-.34,.05),(CROWN-.28,7.76),skip='back')
    for j in k.bays(2,w/2):
        opens=[]
        for z in (9.126,13.067,17.01,22.24):
            opens.append(window(k,z,min(1.581,w/2-.68),2.439))
        if not front and not k.lod:
            for q in opens: q.frame=None
        if not front and k.lod==2: opens=[]
        face(k,PORT,w/2,8.45,25.616,opens)
        if front: hotel_bay(k,w/2,True,arched=True)


def hotel(k):
    r=start(COUNTY,(-139.24,48.47))
    # The last eighteen metres of the quadrant are a projecting loggia.
    wing=np.vstack([r[[0,1,2,5,7,11,15,18,19]],[-54.635,28.386],[-40.72,43.35],r[25:]])
    air_street(k)
    for i,w in k.edges(wing):
        if w<3.4 or i in (8,9):
            k.plate(PORT,rect(w,25.616-Z,w/2,Z))
            continue
        if i in (2,4):
            street_arch(k,w,i==4)
            continue
        n=max(1,round(w/3.696))
        for j in k.bays(n,w/n):
            opens=[window(k,.446,w/n-.739,6.87,style='segment',rise=1.078,shop=True)]
            for z in (9.126,13.067,17.01,22.24):
                opens.append(window(k,z,min(1.581,w/n-.68),2.439))
            if i not in (3,4,5,6,7) and not k.lod:
                for o in opens: o.frame=None
            face(k,PORT,w/n,Z,25.616,opens)
            if i in (3,4,5,6,7): hotel_bay(k,w/n,i>=4)
    k.floor(PORT,wing,z=25.616)
    for z,h,d in [(7.819,.607,.395),(20.064,1.083,.689),(25.008,.694,.497)]:
        band(k,PORT,wing,z,h,d)
    k.loft(SLATE,[[(x,y,z) for x,y in pts] for pts,z in
                  [(wing,25.52),(offset(wing,-2.566),29.976)]])
    k.box('lead',(-119,-71),(27.3,44.17),(28.1,32.263))
    k.box('lead',(-115,-79),(22,36.417),(28.1,32.802))
    k.box('lead',(-111.773,-110.12),(24.4,36.342),(32.677,34.749))
    with k.on(r[20],r[22]):
        county(k)
    with k.at(-61.7,29.14,yaw=23): turret(k)


def county(k):
    w=18.49
    arcade=np.array([[0,0],[w,0],[20.85,10.176],[-.34,17.02]])
    behind=[(-.25,4.435),(19.472,4.435),*arcade[2:]]
    k.prism(PORT,behind,(Z,8.287))
    k.floor(PORT,arcade,z=8.335,down=True)
    k.box(PORT,(-.124,.089),(1.47,4.478),(Z,8.422))
    for i,width in k.edges(arcade):
        if i>1:
            k.plate(PORT,rect(width,26-8.335,width/2,8.335))
            continue
        n=3 if not i else 1
        for j in k.bays(n,width/n):
            pitch=width/n
            fire_bay(k,pitch,i)
            if not i and not j and k.lod<2:
                k.box(IRON,(-1.884,1.884),(3.977,4.279),(4.432,5.234))
                k.text('clock-face','H A S S E L B L A D',0,4.694,.241,.039,3.969)
            if not i:
                k.extrude(PORT,rect(pitch,8.45-Z,0,Z),(0,1.492),
                          [arch(4.733,8.55,n=k.pick(12,5,2),z=-.935)],skip='')
            else:
                # The arcade is open to the pavement on the narrow return too.
                k.extrude(PORT,rect(width,8.44-Z,0,Z),(0,.987),
                          [arch(2.72,8.146,n=k.pick(8,4,2),x=-2.314,z=-.915)],skip='')
                if not k.lod:
                    k.flood(-2.314,1.429,6.725,(-4.16,1.551,2.221),2870,1123)
            face(k,PORT,pitch,8.333,26,[window(k,9.185,2.628,7.34,style='segment',rise=.57),
                 window(k,17.571,2.427,1.505)])
        if i==0:
            with k.at(width/2,0,23.48): clock(k)
        for j in k.bays(6 if not i else 3,width/(6 if not i else 3)):
            if not i and j in (2,3): continue
            attic=arch(1.362,2.346,'segment',.264,3,z=22.255)
            k.plate(GLASS,attic,y=-.134,win=66+j)
            if not k.lod:
                k.trim(PORT,attic,[(0,.126),(0,.306),(.112,.318),(.133,0)],closed=True)
                for x in [-.36,0,.36]: k.box(PORT,(x-.024,x+.024),(-.215,-.121),(22.214,24.416))
                for z in np.arange(22.533,24.474,.39): k.box(PORT,(-.681,.681),(-.178,-.11),(z,z+.04))
                for z in [22.98,23.516,24.07,24.66]:
                    k.ball(PORT,.142,1.362,-.071,z,7,1.392)
    k.floor(PORT,arcade,z=26)
    for z,h,d in [(8.174,.457,.389),(20.135,1.143,.837),(25.343,.735,.429)]:
        band(k,PORT,arcade,z,h,d)
    if k.lod<2:
        for x in [.489,18.074]:
            k.lathe(PORT,[(.329,25.945),(.243,26.441),(.421,26.84),(.187,27.425),
                          (.233,27.583),(0,27.924)],x,.66,n=8)
        with k.at(9.245,0):
            k.extrude(PORT,[(-3.207,25.93),(3.207,25.93),(0,27.923)],(-.293,1.353),skip='')
            k.box(PORT,(-8.534,8.534),(-.304,.05),(19.257,20.094))
            k.text(DARK,'COUNTY   FIRE   OFFICE',0,19.481,.443,.054,-.303)
        k.tube(SLATE,[(5.747,.824,25.852),(5.747,.824,33.478)],.056)
    with k.at(9.245,8.234):
        k.lathe(PORT,[(6.103,25.915),(6.103,27.841),(6.317,28.105),(6.092,28.446)],n=k.pick(36,16,9))
        k.dome('copper-green',6.101,3.737,z=28.38)
        k.lathe('gilt',[(.376,32.079),(.241,33.326),(0,33.523)],n=8)
        for x in [-6,6]:
            k.box(PORT,(x-.8,x+.8),(-.136,1.961),(25.917,35.397))
            if k.lod<2:
                k.box(PORT,(x-1.023,x+1.023),(-.361,2.184),(34.273,34.679))
                k.box(PORT,(x-.855,x+.855),(-.189,2.017),(35.251,35.521))
        if not k.lod:
            for i in range(20):
                a=pi*i/10
                with k.at(yaw=18*i):
                    k.plate(GLASS,arch(1.04,1.335,n=6,z=26.367),y=-6.138,win=314+i)
                    k.tube('copper-green',[(0,6.132*cos(t),28.412+3.749*sin(t))
                                for t in np.linspace(0,pi/2,12)],.067,5)
            k.flood(0,-11.542,27.45,(0,-1.7,31.213),3700,2043)


BRONZE='iron-painted'


def wing(k,side):
    # Front spar and the scallop along the trailing edge, sectioned from
    # Delso's looking-up view. The far wing is lifted in the upstroke.
    ridge=[(.306,.095,1.378),(.258,.348,1.668),(.135,.666,1.867),
           (-.091,1.096,1.997),(-.315,1.432,1.962)]
    trailing=[(.175,.122,1.298),(-.204,.281,1.375),(-.422,.587,1.492),
              (-.492,1.026,1.729),(-.315,1.432,1.962)]
    def bend(p):
        x,y,z=p
        if side==1: return (x,y*.764,z+.333*y)
        return (x,-y,z-.16*y)
    a,b=np.array(list(map(bend,ridge))),np.array(list(map(bend,trailing)))
    rings=[]
    for u,v in zip(a,b):
        d=np.array([.022,0,-.039])
        if np.linalg.norm(u-v)<.01: d*=0
        rings.append([u,(u+v)/2+d,v,(u+v)/2-d])
    k.grid(BRONZE,rings,closed=True,flip=side==-1)
    if k.lod: return
    for i in range(14):
        t=i/14*3.7
        j=int(t)
        r=t-j
        end=b[j]*(1-r)+b[j+1]*r
        base=a[max(0,j-1)]*.55+a[j]*.45
        end+=(-.047,.041*side,.024)
        mid=base*.48+end*.52
        k.tube(BRONZE,[base,mid,end],[.027,.052,.009],n=6)
    k.tube(BRONZE,a,[.083,.076,.049,.032,.008],n=8)


def archer(k):
    with k.shade(.91),k.tint('#5d5d5d'):
        n=k.pick(11,6,4)
        if k.lod==2:
            k.tube(BRONZE,[(0,0,0),(.049,0,.41),(.132,0,.911),(.371,0,1.282),(.572,0,1.548)],
                   [.051,.093,.174,.228,.123],n=4)
        else:
            # Toe, arched instep, supporting leg. A banked torso with a
            # narrow waist leans out over the arm bearing the bow.
            k.tube(BRONZE,[(.073,-.065,0),(.038,-.062,.039),(-.051,-.065,.099),
                     (-.063,-.062,.161),(-.022,-.043,.32),(.008,-.043,.433),
                     (.042,-.048,.546),(.072,-.056,.621),(.101,-.063,.78),(.098,-.062,.939)],
                   [.035,.047,.049,.032,.071,.068,.059,.068,.104,.113],n=n)
            core=[(.79,.10,.086,.134),(.94,.113,.155,.19),(1.054,.175,.122,.143),
                  (1.143,.265,.119,.152),(1.231,.32,.142,.19),(1.336,.368,.137,.228),
                  (1.409,.405,.112,.164),(1.453,.47,.071,.078)]
            k.loft(BRONZE,[[(x+dx,dy*w,z-.366*dx) for dx,dy in
                   [(r*cos(t),sin(t)) for t in np.arange(n)*2*pi/n]] for z,x,r,w in core],angle=72)
            k.tube(BRONZE,[(.437,.02,1.339),(.524,.012,1.486)],.083,n=7)
            with k.at(.568,.012,1.551,roll=33):
                k.ball(BRONZE,.132,n=n,squash=1.258)
                if not k.lod:
                    k.tube(BRONZE,[(.133,0,-.042),(.094,0,.06)],[.034,.017])
                    k.ball(BRONZE,.117,.009,0,-.043,9,.873)
                    for j in range(9):
                        t=.576+j*.66
                        k.tube(BRONZE,[(.061*cos(t),.067*sin(t),.121),
                             (.134*cos(t),.129*sin(t),.11),(.143*cos(t),.136*sin(t),.038),
                             (.193*cos(t)-.043,.137*sin(t),.023)],[.039,.043,.031,.014],n=6)
        k.tube(BRONZE,[(.107,.105,.918),(-.166,.182,.834),(-.326,.224,.835),
             (-.522,.258,1.033),(-.726,.314,1.192),(-.843,.284,1.223),(-.954,.297,1.189)],
             [.124,.109,.07,.081,.038,.046,.024],n=n)
        k.tube(BRONZE,[(.339,-.178,1.356),(.041,-.35,1.272),(-.18,-.377,1.188),
             (-.34,-.346,1.079),(-.414,-.364,1.143)],[.096,.076,.056,.044,.035],n=n)
        k.tube(BRONZE,[(.366,.162,1.344),(.536,.264,1.222),(.719,.292,1.131),
             (.827,.295,1.09),(1.077,.331,.979),(1.121,.336,.982)],[.099,.084,.059,.068,.037,.057],n=n)
        k.tube(BRONZE,[(.934,.337,.426),(1.11,.339,.602),(1.211,.34,.79),(1.122,.34,.963),
             (1.195,.341,1.103),(1.321,.34,1.153),(1.369,.334,1.528)],.017,n=5)
        if not k.lod:
            k.tube(BRONZE,[(.934,.337,.426),(1.369,.334,1.528)],.005,4)
            k.ball(BRONZE,.062,1.135,.331,.973,8,1.28)
            with k.at(.096,0,.854,roll=16):
                k.loft(BRONZE,[[(x+r*cos(t),.227*sin(t),z+.063*sin(t+.61)) for t in np.arange(16)*pi/8]
                               for z,r,x in [(-.067,.194,-.04),(.033,.163,0),(.166,.134,0)]])
            for y in [-.17,-.124,.11,.174]:
                k.tube(BRONZE,[(.259,y,1.053),(.079,y,.927),(-.172,y,.954),
                       (-.339,y,1.038),(-.481,y,.994)],[.062,.051,.056,.055,.02],n=6)
        for s in [-1,1]: wing(k,s)


def fountain(k):
    with k.at(yaw=-9):
        for i in range(8 if k.lod<2 else 2):
            n=1 if k.lod<2 else 4
            radius=[6.3,5.929,5.558,5.187,4.118,3.747,3.376,3.005][i*n]
            k.prism('stone-granite',circle(radius,8,turn=22.5),
                    (Z if not i else .167*i*n-.02,.167*(i+1)*n),bevel=.022)
        with k.tint('#393a39'):
            k.lathe(BRONZE,[(2.026,1.325),(2.493,1.655),(2.493,2.023),(1.053,2.207),
                          (.813,2.687),(1.38,3.14),(1.38,3.489),(1.649,3.623),(1.649,4.56),
                          (.572,4.604),(.451,5.57),(.68,5.754),(.68,6.103),(.169,6.232),
                          (.217,7.112),(0,7.184)],n=8)
        if k.lod<2:
            for z,r,h in [(1.394,2.21,.117),(1.886,2.604,.119),(2.857,1.329,.103),
                            (3.621,1.701,.089),(4.381,1.716,.113),(4.502,1.737,.086),
                            (5.132,.611,.094),(5.269,.544,.067),(5.66,.722,.207),
                            (6.161,.367,.111),(7.079,.293,.065)]:
                k.lathe(IRON,[(r*.873,z-.041),(r,z),(r,z+h),(r*.813,z+h+.04)],n=8)
        if not k.lod:
            for i in range(8):
                with k.at(yaw=i*45):
                    k.trim(IRON,rect(1.05,.522,0,3.783),[(0,0),(0,.054),(.037,.067),(.053,0)],y=-1.53,closed=True)
                    with k.at(0,-1.538,4.055,tilt=90),k.tint('#4e4a46'):
                        k.loft(BRONZE,[[(x,.408*y,z) for x,y in circle(r,12)] for r,z in
                                       [(.442,-.025),(.411,.064),(.287,.104)]])
                    for side in [-1,1]:
                        # Paired S scrolls of the marine frieze.
                        k.tube(IRON,[(x*side,-1.146+.024*j,z) for j,(x,z) in enumerate([
                            (.109,2.973),(.027,2.854),(.141,2.667),(.323,2.627),(.454,2.423),
                            (.421,2.329),(.281,2.297),(.213,2.387),(.25,2.463)])],
                            [.072,.122,.101,.09,.113,.073,.065,.071,.046],6)
                    for j in range(3):
                        with k.at(yaw=15*j-15): k.ball(IRON,.139,0,-1.262,3.421,7,1.63)
                    with k.at(yaw=22.5):
                        for z,r,sz in [(1.87,2.527,.128),(3.826,1.658,.091),(4.306,1.659,.101)]:
                            k.ball(IRON,sz,0,-r,z,8,1.498)
                        k.tube(IRON,[(0,-1.617,3.628),(0,-1.675,4.47)],.072,n=6)
                        k.tube(IRON,[(0,-.164,6.355),(0,-.427,6.688),(0,-.28,6.907),(0,-.157,6.818)],
                               [.039,.071,.064,.043],6)
            for s in (-1,1):
                k.flood(4.223*s,-3.122,1.121,(0,0,4.023),3420,1188)
                k.flood(1.793*s,1.548,2.122,(0,0,8),4030,948)
                k.flood(3.943*s,-2.527,4.528,(0,0,8.112),3990,1041)
    with k.at(z=7.15,yaw=-132): archer(k)


def build(k):
    with k.label('lights'): lights(k)
    with k.label('pavilion'): pavilion(k)
    with k.label('hotel'): hotel(k)
    with k.label('shaftesbury'): fountain(k)


export(site,build,'The County Fire Office and Café Royal share one mapped block. Piccadilly Lights uses a continuous unbranded screen.')
