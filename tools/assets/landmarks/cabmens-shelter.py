"""Cabmen's Shelter, Temple Place, summer 2025.

OSM w481710040, 6.58 x 1.97 m, 20.4 degrees. DSM ridge samples 3.6-3.8 m.
A perspective fit to the two corners and three eaves in the 12 July 2025
Commons view from Temple Place gives the plinth .32, hitching rail .87,
sill 1.47, transom 2.16, eaves 2.57, ridge 3.82, vent cap 4.71 m.
The 10 August view from above the wall shows the slate courses and apron.
Seven equal bays, glazed in alternate bays, three lights across the end.
The west end is shown trading, with the sash propped open and the trestles put away.
"""
from lib import *

ID = 'w481710040'
site = Site('cabmens-shelter', "Cabmen’s Shelter, Temple Place", 530928.5, 180808, replaces=[ID], radius=18)
L, W = 3.29, .985
FOOT = site.lowest(site.outline(ID)) - 1.5
GREEN, TRIM, DARK = '#096342', '#106e4b', '#172329'
P, IRON = 'paint', 'iron-black'


def boarding(k, a, bottom, top):
    if k.lod:
        k.box(P,(-a,a),(.006,.09),(bottom,top))
        return
    count = round(2*a/.093)
    for i in range(count):
        x = -a + i*2*a/count
        edge = x+2*a/count
        with k.soot(k.random.uniform(.82,1)):
            k.grid(P, [[(u,y,z) for u,y in [(x,.014),(x+.012,0),(edge-.012,0),(edge,.014)]]
                       for z in (bottom,top)], level=True)


def fretwork(k):
    # Dark pierced swags above the boarded bays.
    with k.tint('#182820'), k.piece() as garland:
        with k.shade(.39):
            for s in [-1,1]:
                with k.at(mirror=s<0):
                    for i in range(13):
                        t=i/12
                        x=.048+.276*t
                        z=2.463-.132*sin(pi*t)
                        k.plate(P,circle(.01 if i%2 else .013,6,x,z),y=-.01)
                        if i in (4,6,8): k.plate(P,circle(.009,4,x,z-.03),y=-.01)
                    for path in [[(.005,2.47),(.027,2.495),(.07,2.49),(.088,2.46)],
                                 [(.28,2.465),(.32,2.482),(.356,2.457),(.345,2.397),(.333,2.348),(.351,2.322),(.379,2.331)],
                                 [(.008,2.391),(.053,2.356),(.024,2.312),(.057,2.28),(.032,2.249),(.008,2.27)]]:
                        k.tube(P,[(x,-.008,z) for x,z in path],.009,5)
    k.stamp(garland,[(0,0,0)])


def rails(k,length,bays,door):
    h = length/2
    gaps = [(-h-.074,-.354),(.354,h+.074)] if door else [(-h-.074,h+.074)]
    for left,right in gaps:
        k.tube(IRON,[(left,-.074,.87),(right,-.074,.87)],.024,n=k.pick(10,6,4))
    for i in range(bays+1):
        x=i*length/bays-h
        k.tube(IRON,[(x,.015,.87),(x,-.075,.87)],.02)
        k.tube(IRON,[(x-.028,-.074,.87),(x+.028,-.074,.87)],.034)
    k.ball(IRON,.041,-h-.074,-.074,.87)


def hatch(k):
    # The older folding sash, trading position. A shallow kitchen behind the pass.
    with k.label('hatch'):
        threshold(k)
        k.box('timber',(-.43,.43),(-.296,.09),(1.401,1.47),.009)
        for s in [-1,1]:
            k.tube(IRON,[(s*.28,-.24,1.42),(s*.28,-.03,1.23)],.017)
            k.tube(IRON,[(s*.29,-.51,1.945),(s*.29,.01,1.56)],.016)
        with k.at(0,-.068,2.142,tilt=-68):
            k.box(P,(-.331,.331),(-.022,.022),(-.67,.01),.01)
            if k.lod<2:
                for i in [-1,0,1]:
                    for j in range(2):
                        with k.tint('#293d3d'): k.plate('iron-painted',rect(.178,.274,.204*i,-.315-.313*j),y=-.059)
        if k.lod==2: return
        with k.at(0,-.38,1.991,tilt=-68):
            k.box(IRON,(-.17,.17),(-.05,.012),(-.039,.039),.009)
            k.box('clock-face',(-.148,.148),(.006,.023),(-.027,.027))
        k.box('timber',(-.38,.38),(.39,.45),(1.45,2.17))
        for s in [-1,1]:
            k.box(P,(s*.29-.022,s*.29+.022),(-.013,.41),(1.47,2.12))
        k.box('glass-shop',(-.267,.267),(.023,.40),(2.115,2.134))
        k.box('steel',(-.312,.312),(.09,.4),(1.44,1.47))
        with k.shade(.95):
            k.lathe('steel',[(.102,1.47),(.104,1.79),(.11,1.795),(.11,1.81),(.043,1.835),(0,1.835)],-.16,.162,n=14)
            k.ball(IRON,.026,-.16,.162,1.85)
            k.tube(IRON,[(-.16,.07,1.57),(-.16,-.012,1.57),(-.16,-.012,1.538)],.014)
            for i in range(3):
                with k.tint(['#e3d9bb','#8ea99c','#d6cecb'][i]):
                    x=.03+i*.1
                    k.lathe(P,[(.033,0),(.044,.094),(.038,.094),(.033,.022),(0,.022)],x,.044,1.47,n=12)
                    k.tube(P,[(x,.009,1.55),(x,-.02,1.55),(x,-.02,1.505),(x,.01,1.5)],.008)
        for s in [-1,1]:
            with k.at(s*.635,-.07):
                with k.tint('#242a2e'): k.box(P,(-.243,.243),(-.03,.083),(1.495,2.125),.008)
                with k.tint('#fcf0d3'), k.shade(.94):
                    words = ['TEA   90p','Coffee  1.20','Cocoa  1.40','Water   80p','     WC2'] if s<0 else ['ALL DAY','Egg roll   2','Bacon     3','Chips      2','Full fry    6']
                    for i,word in enumerate(words):
                        k.text(P,word,.002,2.006-i*.104,.055,.012,y=-.03)
        for s in [-1,1]:
            k.flood(s*.63,-.45,2.38,(s*.63,-.08,1.72),3000,22)
        k.flood(0,-.41,2.062,(0,.13,1.52),2800,78)
        k.flood(0,-.47,2.075,(0,-.39,.13),2900,85)


def walls(k, length, bays, end='', bank=0):
    w = length / bays
    door = end=='door'
    if k.lod==2:
        # Separate surfaces meeting edge to edge at the glass, no overlapping trim.
        h = length/2
        k.plate(P,rect(length,1.12,0,.34))
        for i in range(bays):
            x=w*(i+.5)-h
            if i%2:
                with k.at(x):
                    for sign in (-1,1):
                        k.plate(P,rect(.079,1.08,sign*(w-.079)/2,1.46))
                    k.plate('glass-window',rect(w-.158,1.08,0,1.46),win=-60-bank-i*20)
                    if end=='hatch': hatch(k)
            else: k.plate(P,rect(w,1.08,x,1.46))
        if not end: k.plate(P,rect(length,.12,0,2.54))
        return
    k.box(P, (-length/2+.18, length/2-.18), (.082,.17), (.30,2.566),
              skip='front back' if end=='hatch' else '')
    for i in range(1,bays):
        x = w*i - length/2
        with k.tint(TRIM):
            k.box(P, (x-.032, x+.032), (-.046, .094), (.34, 2.535))
    for i in range(bays):
        with k.at(w*(i+.5)-length/2):
            a = w/2-.032
            with k.tint(TRIM):
                for z in [1.15, 1.46, 2.16, 2.57]:
                    k.box(P,(-a,a),(-.052,.083),(z-.032,z+.032),.014)
            if i%2:
                hole = end=='hatch'
                k.plate('glass-window',rect(w-.064, .356 if hole else 1.10,0,2.19 if hole else 1.46),y=.026,win=-28-i*22-bank)
                for x in (-a/3, a/3):
                    k.box(P, (x-.015,x+.015),(-.018,.04),(2.17 if hole else 1.48,2.55))
                if hole:
                    hatch(k)
                else:
                    k.box(P, (-a,a),(-.022,.04),(1.785,1.82))
                    if not k.lod: k.trim(P,rect(2*a-.09,1.017,0,1.506),[(0,-.028),(0,.007),(.021,.024),(.044,.024),(.044,-.028)],closed=True)
            else:
                boarding(k,a,1.445,2.17)
                if end=="hatch" and not k.lod:
                    k.plate('glass-window',rect(2*a,.36,0,2.184),y=.024,win=-191-i*15)
                    for x in [-a/3,a/3]: k.box(P,(x-.016,x+.016),(-.016,.04),(2.17,2.55))
                else: k.box(P,(-a,a),(.006,.094),(2.15,2.56))
                k.box(P,(-.018,.018),(-.02,.038),(1.47,2.15))
                if not k.lod and not end: fretwork(k)
            boarding(k,a,.326,1.16)
            k.box(P,(-a,a),(.006,.089),(1.15,1.46))
            if not k.lod:
                for z,h in [(.35,.766),(1.18,.248)]:
                    k.trim(P,rect(2*a-.06,h-.038,0,z+.019),[(0,-.012),(0,.01),(.016,.02),(.03,.02),(.03,-.015)],closed=True)
            if door and i==1:
                k.box(IRON,(.186,.254),(-.043,.02),(1.223,1.393))
                k.ball('gilt',.037,.22,-.071,1.32)
                k.box('stone-granite',(-.4,.4),(-.32,.04),(FOOT,.19),.01)
            if not end and i<6:
                with k.at(w/2,-.087,.18):
                    k.box('aluminium',(-.344,.344),(0,.043),(-.038,.038))
                    if not k.lod:
                        for j in range(7):
                            for z in (-.012,.012):
                                k.plate(IRON,rect(.078,.016,.094*(j-3),z-.008),y=-.011)
    rails(k,length,bays,door)


def roof(k):
    with k.at(yaw=90):
        k.extrude(P,[(-1,2.54),(1,2.54),(0,3.64 if k.lod==2 else 3.74)],(-L,L),skip='')
        fascia = [(-1.17,2.55),(0,3.78),(1.17,2.55),(1.17,2.49),(0,3.72),(-1.17,2.49)]
        if not k.lod:
            k.extrude('slate',fascia,(-3.44,3.44),skip='')
        else:
            for yaw in (0,180):
                with k.at(yaw=yaw): k.plate('slate',fascia,y=-3.44)
    for yaw in (0,180):
        with k.at(yaw=yaw):
            # Scalloped slate bands. At distance they merge into two pale courses.
            if k.lod:
                k.grid('slate',[[(x,y,z) for x in [-3.44,3.44]] for y,z in
                                [(0,3.72),(-1.17,2.49),(-1.17,2.55)]])
                with k.at(0,-1.17,2.55,tilt=degrees(atan2(1.23,1.17))), k.tint('#958f83'):
                    stops = [0,.32,.556,.95,1.186,hypot(1.23,1.17)]
                    for i,(a,b) in enumerate(zip(stops,stops[1:])):
                        k.floor(P if i%2 else 'slate',rect(6.88,b-a,0,a))
            if not k.lod:
                with k.at(0,-1.17,2.55,tilt=degrees(atan2(1.23,1.17))):
                    for row in (3,4,8,9):
                        for i in range(34-row%2):
                            x = (i-16.5+.5*(row%2))*.2
                            z = row*.126-.095
                            with k.tint(k.random.choice(['#a7a297','#9a978e','#a19f97','#918d82'])):
                                k.prism(P, [(x-.099,z+.06),(x,z),(x+.099,z+.06),(x+.099,z+.17),(x,z+.225),(x-.099,z+.17)],
                                        (0,.016+.013*(row%2)))
            # Lead apron dresses over the slates, wide enough to clear both cheeks.
            if k.lod < 2:
                k.grid('lead',[[(x,-d,h) for x in (-.38,.38)] for d,h in
                               [(.642,3.09),(.642,3.207),(.412,3.49),(.332,3.56),(.332,3.79),(.31,3.81)]])
            if k.lod==2: continue
            with k.at(yaw=90):
                with k.tint(TRIM):
                    for s in (-1,1):
                        k.tube(P,[(0,-3.427,3.66),(s*1.16,-3.427,2.44)],.058,n=4)
                        if not k.lod:
                            k.tube(P,[(0,-3.45,3.68),(s*1.16,-3.45,2.46)],.015)
                            for i in range(10):
                                x=s*(i+.5)*.096
                                k.box(P,(x-.045,x+.045),(-3.302,-3.28),(2.58,3.66-abs(x)*1.01))
                            k.box(P,(s*.33-.022,s*.33+.022),(-3.34,-3.285),(2.58,3.37),.004)

    # Red roll, pierced crest and turned stops.
    k.tube('tile-red',[(-3.47,0,3.75),(3.47,0,3.75)],.095)
    for s in (-1,1):
        k.lathe('tile-red',[(.07,3.77),(.05,3.83),(.034,3.97),(.066,4.0),(.06,4.045),(0,4.07)],s*3.4,n=k.pick(12,6,5))
        if k.lod < 2:
            with k.tint('#853e2e'):
                with k.piece() as crest:
                    holes=[circle(.023,8,0,3.89)] if not k.lod else []
                    k.extrude(P,[(-.10,3.8),(.10,3.8),(.10,3.88),(0,3.99),(-.10,3.88)],(-.02,.02),holes,skip='')
                k.stamp(crest,[(s*(.49+.2*i),0,0) for i in range(15)])

    with k.tint('#142628'):
        k.box(P,(-.29,.29),(-.29,.29),(3.46,4.35))
    for yaw in range(0,360,90):
        with k.at(yaw=yaw):
            k.box(P,(-.337,-.26),(-.337,-.26),(3.82,4.34),.008)
            for i in range(5):
                with k.at(y=-.319,z=3.855+.10*i,tilt=32):
                    k.box(P,(-.284,.284),(-.062,.066),(-.017,.017),.005)
    k.box(P,(-.376,.376),(-.376,.376),(3.775,3.844),.01)
    if not k.lod: k.box(P,(-.384,.384),(-.384,.384),(4.295,4.337),.01)
    cap = [(.433,4.335),(.433,4.38),(.38,4.4),(.345,4.44),(.285,4.62),(.215,4.68),(.10,4.71)]
    k.loft('lead',[[(x,y,z) for x,y in rect(2*r,2*r,0,-r)] for r,z in cap])
    if not k.lod:
        for yaw in range(0,360,90):
            with k.at(yaw=yaw):
                for i in [-1,-.48,0,.48]:
                    k.tube('lead',[(r*i,-r,z) for r,z in cap],.012,n=5)


def baskets(k):
    """Coir baskets hung on three chains, with trailing foliage and pelargoniums."""
    if k.lod == 2: return
    with k.label('baskets'), k.piece() as basket:
        k.tube(IRON,[(0,.008,.565),(0,.26,.565),(0,.26,.39)],.013)
        k.tube(IRON,[(0,.24,.428),(0,0,.565)],.01)
        for t in range(3):
            c,s=cos(2*pi*t/3),sin(2*pi*t/3)
            k.tube(IRON,[(0,0,.57),(.203*c,.203*s,.015)],.006,n=4)
        k.lathe('timber',[(0,-.16),(.088,-.14),(.19,-.06),(.211,0),(.218,.026),(0,.026)],n=12)
        with k.tint('#44552b'):
            k.ball(P,.212,z=.04,squash=.56,n=10)
        if not k.lod:
            rng=random.Random(207)
            for i in range(26):
                with k.at(yaw=137.51*i):
                    x = rng.uniform(.125,.245)
                    length = rng.uniform(.15,.49)
                    if x>.184:
                        k.tube(P,[(.18,0,.064),(.24,0,0),(.26,0,-length*.55),(x+.032,0,-length)],.005,n=4)
                    for j in range(6 if x>.184 else 2):
                        with k.tint(rng.choice(['#487434','#6d873d','#829549','#304f2d'])):
                            with k.at(x+.016*j if j<2 else .25,rng.uniform(-.045,.045),
                                      .104-j*.03 if j<2 else -length*(j-1)/4,roll=36 if j<2 else 67):
                                k.grid(P,[[(u,v,t) for u,v in circle(r,5)] for t,r in ((-.013,0),(0,.039),(.013,0))],closed=True,level=True)
                    if i%3==2: continue
                    with k.tint(rng.choice(['#ba1146','#f57694','#b8559a','#f8e2be'])):
                        with k.shade(.94), k.at(x,0,.226-x*.39,roll=53):
                            for a in range(5):
                                k.grid(P,[[(u,v,t) for u,v in circle(r,5,.035*cos(1.257*a),.035*sin(1.257*a))] for t,r in ((-.02,0),(0,.028),(.02,0))],closed=True,level=True)
                            with k.tint('#ffc45e'): k.ball(P,.015,z=.012,n=6)
    # One pair on the street, a string of baskets down the riverside.
    k.stamp(basket,[(x,s*(W+.268),1.962 if i%2==0 else 1.91,90+90*s) for s in [-1,1]
                    for i,x in enumerate([-3.18,-1.235,.93,3.18]) if s<0 or i in [0,3]])


def threshold(k):
    # Raised timber standing board, bolted to a dark sleeper. The rail stays behind it.
    k.box('timber',(-.484,.484),(-.79,.025),(FOOT,.121),.01)
    k.box('timber',(-.436,.436),(-.61,.018),(.105,.238),.008)
    if not k.lod:
        for i in range(6):
            x=(i-2.5)*.144
            with k.tint('#84705a' if i%2 else '#94816b'):
                k.box(P,(x-.07,x+.07),(-.624,-.011),(.23,.26),.006)
            for y in [-.59,-.106]:
                k.lathe('steel',[(.006,.26),(.006,.264),(0,.265)],x,y)
        for s in (-1,1):
            for x in [.13,.344]:
                k.box(IRON,(s*x-.071,s*x+.071),(-.803,-.788),(.028,.098))


def build(k):
    with k.at(yaw=site.yaw(ID)):
        with k.tint(DARK):
            k.box(P,(-L-.046,L+.046),(-W-.046,W+.046),(min(FOOT,-1.65),.34),.012)
        with k.tint(GREEN):
            for a in [0,180]:
                with k.at(yaw=a):
                    with k.at(0,-W): walls(k,L*2,7,bank=a//3)
                    with k.at(L,0,yaw=90): walls(k,W*2,3,'door' if a==0 else 'hatch',120+a//6)
                    if k.lod==2: continue
                    for x in [-L,L]:
                        k.box(P,(x-.05,x+.05),(-W-.05,-W+.05),(1.19,2.575),.01)
                        k.box(IRON,(x-.052,x+.052),(-W-.061,-W+.051),(.34,1.19),.014)
                        k.tube(IRON,[(x,-W-.069,.87),(x,-W-.069,1.24)],.018)
            with k.label('roof'): roof(k)
            baskets(k)


export(site, build, "Summer, open for tea. [exempt footprint: 6.58 × 1.97 m walls on w481710040, 6.88 × 2.34 m eaves. Counting every 1 m cell touched by the roof against cell centres in a two-cell-wide hut inflates the overhang.]")
