"""Temple Place mess, a separate set on the same origin as the street model.

6.58 by 1.97 m outside (w481710040), 6.38 by 1.77 m between linings. Deck
.32 above pavement, sash sill 1.14 above deck, ceiling 2.26. Seven .94 m bays.
Historic England DP150316, Temple Place through the hatch, and DP150407,
Wellington Place mess, inform the galley, transoms, strip lights and hinged
Formica leaves. The props and seating plan belong to the game's regulars.

In this frame north is up the aisle towards Reet, east is the street side.
Seat origins sit on the cushion, counter at shoe level, camera at seated eye.
"""
from lib import *
from scene_marks import anchors

ID = 'w481710040'
site = Site('cabmens-shelter-interior', 'Temple Place • The mess', 530928.5, 180808, radius=18)
TURN, DECK = site.yaw(ID)+90, .32
W, L = .885, 3.19
P, BLACK, METAL = 'paint', 'iron-black', 'steel'
CREAM, IVORY, GREEN, EDGING = '#e9dfc7', '#fff3d9', '#1e5544', '#bcb39e'
RED, BUTTER, BLUE, OX = '#b23725','#dca747','#396379','#78332c'
SEATS = [(1,-1.39),(-1,-1.13),(1,-.56),(-1,-.24),(1,.23)]
MARKS = {f'seat-{i+1}': ((s*.668,y,.465),(0,y,.465)) for i,(s,y) in enumerate(SEATS)}
MARKS.update(counter=((.105,1.545,0),(.105,0,0)), camera=((0,-2.185,1.23),(0,.22,1.18)))


def block(k,colour,x,y,z,w,d,h,b=0):
    """Centre in plan, standing on z."""
    with k.tint(colour):
        k.box(P,(x-w/2,x+w/2),(y-d/2,y+d/2),(z,z+h),b)


def mug(k,x,y,z,colour=IVORY,turn=0,full=False):
    with k.at(x,y,z,yaw=turn), k.tint(colour):
        n=k.pick(16,8,6)
        k.lathe(P,[(0,0),(.032,0),(.04,.009),(.045,.094),(.044,.1),(.039,.1),(.038,.012),(0,.012)],n=n)
        k.tube(P,[(.04,0,.081),(.069,0,.079),(.077,0,.064),(.072,0,.037),(.039,0,.02)],.008,n=6)
        if not k.lod:
            with k.tint('#b98552' if full else '#8e694d'):
                if full: k.floor(P,circle(.039,n),z=.085)
                else: k.lathe(P,[(.038,.048),(.037,.048),(.037,.054),(.038,.054)],n=n)
            with k.tint(BLUE if colour==IVORY else IVORY):
                k.lathe(P,[(.045,.077),(.046,.087)],n=n)


def sauce(k,x,y,z,colour):
    with k.at(x,y,z):
        with k.tint(colour):
            k.lathe(P,[(.029,0),(.035,.008),(.035,.10),(.025,.139),(.015,.15),(.015,.171),(0,.171)],n=k.pick(12,7,5))
        with k.tint(IVORY):
            k.lathe(P,[(.021,.153),(.021,.17),(.008,.179),(.004,.198),(0,.198)],n=10)
            k.lathe(P,[(.036,.031),(.036,.085)],n=k.pick(12,7,5))
        with k.tint(colour):
            k.lathe(P,[(.037,.041),(.037,.051)],n=12)


def book(k,x,y,z,w,d,h,col,turn):
    with k.at(x,y,z,yaw=turn):
        block(k,IVORY,0,0,.003,w-.012,d-.009,h-.006)
        for t in [0,h-.003]: block(k,col,0,0,t,w,d,.003)
        block(k,col,0,-d/2,0,w,.011,h)
        block(k,IVORY,0,-d/2-.006,h*.37,w*.4,.003,h*.24)


def tableware(k):
    if k.lod==2: return
    top=.746
    for i,(s,y) in enumerate(SEATS):
        mug(k,s*.379,y+(.137 if i==4 else .075),top,[IVORY,BLUE,RED,IVORY,GREEN][i],40+i*62,i!=1)
    mug(k,-.134,-1.737,top,IVORY,-149,True)
    for x,y in [(.363,-.975),(-.35,.226)]:
        block(k,'#834f2d',x,y,top,.18,.213,.021,.009)
        sauce(k,x-.044,y+.051,top+.021,RED)
        sauce(k,x+.044,y+.051,top+.021,'#592e22')
        for s in [-1,1]:
            with k.tint(CREAM if s<0 else '#684735'):
                k.lathe(P,[(.024,0),(.025,.053),(.018,.079),(0,.08)],x+s*.037,y-.046,top+.021,n=8)
            k.lathe(METAL,[(.02,0),(.021,.014),(0,.018)],x+s*.037,y-.046,top+.09,n=8)
    if k.lod: return
    for s,y in [(1,-.693),(-1,-1.454),(1,.067)]:
        with k.at(s*.39,y,top):
            with k.tint(IVORY):
                k.lathe(P,[(0,0),(.073,0),(.116,.018),(.119,.025),(.109,.025),(.077,.01),(0,.01)],n=20)
            # The last corner of a buttered round and a knife.
            for j in range(2):
                with k.at(-.017,.038,.012+j*.012,yaw=9*j):
                    with k.tint('#b46a2e'): k.prism(P,[(-.054,-.065),(.065,-.042),(-.04,.058)],(0,.014))
                    with k.tint('#ecc082'): k.floor(P,[(-.05,-.059),(.053,-.04),(-.038,.049)],z=.015)
            with k.at(.091,-.013,.026,yaw=6,tilt=4):
                k.box(METAL,(-.009,.009),(-.066,.12),(0,.005))
                block(k,OX,0,.082,.002,.023,.096,.01)
    # Paper rounds, tea stains, an A-Z with folded slips and a pencil.
    with k.at(.356,-1.543,top,yaw=-8):
        book(k,0,0,0,.14,.201,.033,BLUE,0)
        block(k,CREAM,.013,.012,.033,.086,.163,.002)
        with k.tint(BUTTER): k.tube(P,[(-.044,-.086,.041),(.05,.057,.041)],.005,6)
        for i in range(8): block(k,BLUE,.013,-.034+i*.013,.035,.071,.002,.001)
    for x,y in [(.067,-1.728),(-.326,-.577),(.355,-.15)]:
        with k.tint('#99764b'):
            k.sweep(P,circle(.039,23,x,y),[(0,.003),(-.004,.003)],top)
    for i in range(5):
        k.lathe('gilt' if i%2 else 'aluminium',[(.012,0),(.012,.003),(0,.003)],.041+.029*i,-1.834+.018*(i%2),top,n=10)


def pictures(k):
    """A line of invented badge photos, laminated and thumbtacked in date order."""
    if k.lod==2: return
    with k.at(W,-.94,yaw=-90):
        block(k,'#68422b',0,-.042,1.225,.71,.047,.544,.011)
        block(k,'#b28e61',0,-.066,1.251,.658,.014,.492)
        for i in range(8):
            with k.at((i%4-1.5)*.154,-.081,1.27+(i//4)*.229,roll=3*((i*3)%5-2)):
                block(k,CREAM if i%3 else '#d8bc99',0,0,0,.139,.009,.186)
                if k.lod: continue
                skin=['#bc815f','#9a603d','#dda77d','#805039'][(i+1)%4]
                with k.tint(['#b5bdba','#74949c','#b99069'][i%3]): k.plate(P,rect(.114,.12,0,.043),y=-.008)
                with k.tint(['#37494f','#663a2b','#30333e'][i%3]):
                    k.plate(P,arch(.108,.051,rise=.034,z=.043),y=-.011)
                with k.tint(skin): k.plate(P,circle(.031,10,0,.114),y=-.014)
                with k.tint(['#38312d','#6a4227','#cac1a3'][i%3]):
                    k.plate(P,[(-.032,.108),(-.03,.136),(-.017,.149),(.019,.149),(.032,.13),(.034,.109),(.019,.132),(-.02,.126)],y=-.017)
                    for dx in [-.012,.012]: k.plate(BLACK,circle(.003,5,dx,.114),y=-.018)
                block(k,'#202932',0,-.008,.021,.077,.005,.008)
                with k.tint(RED if i%2 else BUTTER): k.ball(P,.008,0,-.012,.175,n=6)


def condensation(k,x,y,z,w,h,seed):
    # Cool diffuse glass light breaking through a fogged, warmer perimeter.
    with k.at(x,y,z):
        rng=random.Random(seed)
        # A fogged pane catches light at its centre, with colder runs at the bottom.
        if k.lod:
            with k.tint('#d2d7cd'): k.plate(P,rect(w,h))
            return
        for j in range(3):
            for i in range(3):
                def sample(u,v):
                    return (w*(u/3-.5),0,h*v/3)
                k.quad(P,sample(i,j),sample(i+1,j),sample(i+1,j+1),sample(i,j+1))
                pane=k.parts[k.where][-1]
                for col,(u,v) in zip(pane['c'],[(i,j),(i+1,j),(i+1,j+1),(i,j+1)]):
                    col[:3]=linear('#fff9e9' if u in [1,2] and v in [1,2] else
                                   '#dee3da' if v>0 else '#9fb3b7')
        for i in range(8):
            tx=w*rng.uniform(-.44,.44)
            a=h*rng.uniform(.025,.59)
            b=min(h*.94,a+rng.uniform(.02,.135))
            with k.tint('#e0e3d6' if i%3 else '#a2b5bb'):
                k.plate(P,[(tx-.002,a),(tx+.002,a),(tx+.001,b)],y=-.003)
                k.plate(P,circle(.003,6,tx,a),y=-.011)


def glazing(k,w,three,bank):
    # An upright sash with independently hinged transoms.
    block(k,'#262626',0,-.022,1.128,w,.055,1.084)
    count = 3 if three else 1
    width=w/count
    for i in range(count):
        x=width*(i-(count-1)/2)
        if not k.lod:
            block(k,IVORY,x,-.045,1.832,width-.009,.048,.38,.012)
            block(k,EDGING,x,-.068,1.859,width-.064,.02,.318)
        for j,z in enumerate([1.182,1.511,1.884]):
            condensation(k,x,-.085 if j==2 else -.052,z,width-(.103 if j==2 else .035),
                         .27 if j==2 else .302,bank*71+i*3+j)
    if k.lod<2:
        for x in [-w/2,w/2]:
            block(k,CREAM,x,-.058,1.112,.042,.076,1.108,.009)
        block(k,IVORY,0,-.079,1.108,w+.072,.143,.045,.012)
        block(k,IVORY,0,-.059,1.818,w+.044,.093,.042,.009)


def lining(k,half,n,end):
    # Full outer face even on the enclosed set, for correct shadow casting.
    block(k,CREAM,0,.05,-2,half*2+.20,.10,4.265)
    block(k,'#aba384',0,-.024,0,half*2,.05,.103)
    for i in range(n):
        with k.at((i-(n-1)/2)*.94):
            if end or i%2:
                glazing(k,.72 if end else .79,k.lod<2,i)
            elif not k.lod:
                for s in [-1,1]:
                    block(k,IVORY,s*.438,-.018,1.1,.036,.043,1.15)
    if k.lod<2:
        block(k,EDGING,0,-.017,1.077,half*2,.035,.031)
        block(k,IVORY,0,-.031,2.204,half*2,.079,.055,.012)


def mess(k):
    # The end seat and table bridge are shown closed on their hinges.
    for s in (-1,1):
        block(k,GREEN,s*.68,-.777,.03,.35,2.43,.391)
        block(k,OX,s*.68,-.777,.386,.41,2.43,.079,.023)
        block(k,OX,s*.844,-.777,.438,.077,2.43,.30,.019)
        block(k,'#d6bd8d',s*.376,-.776,.704,.304,2.301,.042,.01)
        if k.lod<2:
            k.box('aluminium',tuple(sorted((s*.216,s*.534))),(-1.94,.383),(.689,.724),.009)
            for y in [-1.51,.32]:
                k.lathe(BLACK,[(.107,.002),(.107,.024),(.034,.036),(.034,.674),(.08,.719)],x=s*.39,y=y)
    for s in [-1,1]: block(k,GREEN,s*.565,-2.213,0,.59,.408,.39)
    block(k,'#624634',0,-2.21,.353,.546,.411,.037)
    block(k,OX,0,-2.213,.39,1.72,.443,.075,.017)
    for x,w in [(0,.545),(-.57,.58),(.57,.58)]:
        block(k,OX,x,-2.394,.454,w,.084,.362,.017)
    for x in [-.38,.38]:
        k.tube(METAL,[(x,-2.016,.416),(x,-2.382,.416)],.014)
    block(k,'#d6bd8d',0,-1.735,.704,.449,.365,.042,.009)


def galley(k):
    block(k,GREEN,.30,1.008,0,1.169,.329,.879)
    block(k,'#996342',.293,.982,.855,1.18,.456,.085,.021)
    for s in [-1,1]:
        block(k,IVORY,s*.675,2.486,0,.42,1.38,.855)
        k.box(METAL,tuple(sorted((s*.453,s*.89))),(1.773,3.15),(.85,.894),.012)
        for z in [1.41,1.847]:
            block(k,GREEN,s*.744,2.12,z,.29,2.14,.047)
    block(k,CREAM,0,2.955,0,.92,.47,.84)
    k.box(METAL,(-.48,.48),(2.696,3.199),(.84,.89))
    block(k,IVORY,0,1.118,1.895,1.77,.269,.066)


def letters(k,words,x,y,z,size,colour=IVORY):
    if not k.lod:
        with k.tint(colour): k.text(P,words,x,z,size,.004,y=y)
    elif k.lod==1:
        block(k,colour,x,y-.003,z+.007,min(.39,len(words)*size*.64),.006,.011)


def urn(k,x,y,z):
    with k.at(x,y,z):
        n=k.pick(24,12,8)
        k.lathe(BLACK,[(.125,0),(.137,.016),(.137,.075),(.117,.104)],n=n)
        k.lathe('aluminium',[(.126,.083),(.14,.092),(.14,.422),(.148,.435),(.148,.458),(.115,.469),(.036,.493),(0,.493)],n=n)
        k.lathe(BLACK,[(.028,.481),(.021,.5),(.042,.515),(.042,.533),(0,.538)],n=n)
        if k.lod==2: return
        k.lathe(METAL,[(.142,.128),(.142,.142),(.14,.142)],n=n)
        for s in [-1,1]:
            k.tube(BLACK,[(s*.126,0,.381),(s*.198,0,.381),(s*.188,0,.337),(s*.125,0,.337)],.016)
        k.tube(METAL,[(0,-.129,.176),(0,-.208,.176),(0,-.208,.131)],.019)
        k.tube(BLACK,[(0,-.178,.182),(0,-.178,.221),(0,-.215,.264)],.013)
        block(k,RED,0,-.207,.243,.063,.019,.032,.005)
        block(k,'#393b3d',.076,-.123,.243,.02,.023,.14)
        block(k,'#cfe1e4',.076,-.137,.251,.009,.005,.124)
        with k.at(0,-.144):
            k.plate('clock-face',circle(.006,8,0,.052))
            k.plate(BLACK,rect(.105,.054,0,.312))
            letters(k,'HOT',0,-.005,.323,.028)
        block(k,EDGING,0,-.215,0,.141,.12,.028)
        mug(k,0,-.209,.028,IVORY)


def clock(k):
    with k.at(.10,.911,1.995):
        k.tube(P,[(0,0,0),(0,.18,0)],.134,n=24)
        k.plate(P,circle(.134,36),y=-.009)
        with k.tint(CREAM): k.plate(P,circle(.117,36),y=-.014)
        if k.lod==2: return
        for i in range(12):
            with k.at(roll=i*30):
                k.plate(BLACK,rect(.007,.023 if i%3==0 else .014,0,.085),y=-.018)
        for angle,r in [(160,.059),(121,.085)]:
            with k.at(roll=angle): k.plate(BLACK,rect(.009,r,0,-.01),y=-.022)
        with k.at(roll=56): k.plate(P,rect(.005,.119,0,-.018),y=-.026)


def menu(k):
    with k.at(-.562,.937):
        block(k,'#81432e',0,0,1.283,.55,.048,.624,.013)
        block(k,'#212d2c',0,-.025,1.314,.5,.017,.566)
        block(k,IVORY,0,-.042,1.753,.415,.009,.005)
        letters(k,'THE TEMPLE',0,-.037,1.793,.048)
        for i,(meal,price) in enumerate([('Tea','90p'),('Bacon roll','3'),('Double egg','4'),('Bubble','2'),('Full fry','6')]):
            with k.at(roll=(i%3-1)*.5):
                letters(k,meal,-.04,-.038,1.665-i*.075,.038)
                letters(k,price,.171,-.038,1.665-i*.075,.036,'#f3c785')
        block(k,'#895a36',0,-.05,1.286,.55,.061,.022,.005)
        k.tube(P,[(.072,-.059,1.322),(.176,-.059,1.322)],.009,7)


def kitchen(k):
    # The worktop is broken around Reet. The water boiler sits on the pass.
    with k.at(.573,1.043,.94): urn(k,0,0,0)
    with k.tint(RED): clock(k)
    menu(k)
    if k.lod==2: return
    for i in range(4):
        block(k,'#32644c',-.131+i*.283,.837,.079,.251,.038,.714,.011)
        block(k,GREEN,-.131+i*.283,.812,.119,.196,.03,.626,.013)
    for s in [-1,1]:
        with k.at(s*.461,2.456,yaw=-s*90):
            for x in [-.444,0,.444]:
                block(k,EDGING,x,-.01,.037,.434,.028,.759,.01)
                block(k,IVORY,x,-.03,.059,.398,.02,.721)
                k.tube(METAL,[(x-.086,-.038,.68),(x-.086,-.08,.68),(x+.086,-.08,.68),(x+.086,-.038,.68)],.014)
            for z in [1.41,1.847]:
                for x in [-.6,.27]:
                    k.tube(METAL,[(x,.368,z-.18),(x,.145,z)],.012)
        # Mugs left here by different drivers.
        for i in range(9):
            if not k.lod and s<0 and i in [2,3]: continue
            mug(k,s*.673,1.19+i*.208,1.457,[IVORY,BLUE,RED,GREEN,BUTTER][(i+s)%5],85+24*i)
        if not k.lod:
            for i in range(8):
                with k.at(s*.744,1.238+i*.236,1.894):
                    h=k.random.uniform(.143,.284)
                    if (i+s)%3==0:
                        block(k,[RED,BLUE,GREEN][i%3],0,0,0,.166,.157,h,.009)
                        block(k,IVORY,0,0,h*.42,.171,.162,.072)
                    else:
                        with k.tint([OX,RED,BUTTER,'#9e7949'][i%4]):
                            k.lathe(P,[(.073,0),(.076,.012),(.076,h-.03),(.065,h),(.041,h),(0,h)],n=12)
                        k.lathe(METAL,[(.073,h-.012),(.073,h+.01),(0,h+.01)],n=12)
                        with k.tint(IVORY): k.lathe(P,[(.078,.035),(.078,h*.64)],n=12)
    # Two rings and a frying pan on the right, the sink on the left.
    block(k,'#2e3335',.645,2.298,.894,.362,.845,.037,.012)
    for y in [2.089,2.50]:
        k.lathe(METAL,[(.136,.926),(.136,.942),(.117,.946),(.11,.933),(0,.933)],.645,y,n=20)
    k.lathe(BLACK,[(.097,.94),(.142,.993),(.135,.997),(.094,.953),(0,.953)],.645,2.089,n=26)
    k.tube(BLACK,[(.54,2.088,.986),(.369,1.97,1.017)],.019)
    with k.tint(IVORY): k.ball(P,.064,.639,2.082,.956,n=16,squash=.13)
    with k.tint(BUTTER): k.ball(P,.027,.652,2.082,.967,n=10,squash=.43)
    block(k,'#535354',-.65,2.49,.894,.324,.46,.018,.008)
    k.tube(METAL,[(-.8,2.78,.886),(-.8,2.78,1.125),(-.8,2.753,1.155),(-.686,2.634,1.155),(-.67,2.603,1.126),(-.67,2.603,1.085)],.016)
    # Stacked crockery, loaf, grill, fridge door and towel.
    for i in range(8):
        with k.tint(IVORY):
            k.lathe(P,[(.084,0),(.135,.025),(.135,.034),(.095,.02),(0,.02)],-.658,2.004,.894+.022*i,n=16)
    k.box(METAL,(-.412,.23),(2.802,3.143),(.89,1.115),.016)
    block(k,'#3a3b3d',-.091,2.798,.921,.576,.038,.173,.009)
    for i in range(3):
        with k.tint(RED if not i else IVORY): k.tube(P,[(-.27+.166*i,2.752,.99),(-.27+.166*i,2.796,.99)],.033)
    block(k,IVORY,-.08,2.667,.056,.71,.074,.733,.021)
    block(k,'#252327',-.08,2.613,.589,.665,.045,.032)
    for i in range(8):
        block(k,'#c88742',.338,2.799+i*.038,.89,.156,.036,.165,.013)
    if k.lod: return
    for i in range(12):
        with k.tint(IVORY if i%4 else RED):
            x=-.287+.018*i
            k.grid(P,[[(t,y,z) for t in (x,x+.018)] for y,z in [(2.548,.304+.018*sin(i)),(2.578,.611),(2.631,.629)]])
    for i in range(5):
        with k.tint(IVORY): k.lathe(P,[(.034,0),(.042,.081),(.039,.084),(.033,.012),(0,.012)],-.167,.975,.94+i*.023,n=12)
    mug(k,.082,.864,.94,BUTTER,25,True)
    # Ticket spike and the biscuit tin with its loose-fitting lid.
    k.lathe(METAL,[(.038,0),(.038,.013),(.003,.026),(.002,.2),(0,.21)],-.051,1.115,.94)
    for i in range(6):
        with k.at(-.051,1.115,.964+i*.006,yaw=13*i): block(k,IVORY,0,0,0,.115,.087,.005)
    with k.tint(BLUE):
        k.lathe(P,[(.076,0),(.076,.158),(.079,.167),(0,.167)],.263,1.085,.94,n=16)
        k.lathe('gilt',[(.077,.063),(.077,.082)],.263,1.085,.94,n=16)
    for i in range(5):
        book(k,.747-.12*i,1.105,1.961,.094,.205,.194,[OX,EDGING,GREEN,BLUE,BUTTER][i],0)


def cab(k):
    """Little painted FX-style cab, 66 cm long, from an original side elevation."""
    with k.at(y=-.028):
        with k.tint('#262926'):
            k.plate(P,[(-.326,.034),(-.326,.137),(-.307,.162),(-.21,.171),(-.171,.24),(-.164,.261),
                       (-.124,.272),(.154,.272),(.201,.248),(.244,.176),(.302,.145),(.323,.085),(.308,.034)])
        for s in [-1,1]:
            x=.216*s
            for r,col,d in [(.065,CREAM,-.004),(.056,'#242122',-.008),(.03,EDGING,-.012),(.021,IVORY,-.016)]:
                with k.tint(col): k.plate(P,circle(r,16,x,.05),y=d)
        with k.tint(CREAM):
            for window in [[(-.189,.158),(-.146,.247),(-.039,.247),(-.039,.158)],
                           [(-.023,.158),(-.023,.247),(.088,.247),(.088,.158)],
                           [(.105,.158),(.105,.247),(.164,.234),(.211,.158)]]:
                k.plate(P,window,y=-.006)
            k.plate(P,rect(.58,.006,0,.129),y=-.012)
            k.plate(P,rect(.246,.006,0,.052),y=-.012)
            k.plate(P,rect(.043,.018,-.306,.103),y=-.014)
            for x in (-.17,-.035,.094): k.plate(P,rect(.006,.073,x,.056),y=-.012)
        block(k,BUTTER,-.069,-.007,.268,.081,.01,.023)
        block(k,RED,.299,-.006,.104,.031,.01,.021)


def notice(k,title,colour):
    block(k,'#a9946f',0,-.031,0,.39,.043,.442,.01)
    block(k,IVORY,0,-.055,.019,.36,.01,.403)
    block(k,colour,0,-.063,.325,.35,.005,.086)
    letters(k,title,0,-.069,.347,.035)
    for i in range(9):
        w=[.284,.27,.23,.298][i%4]
        block(k,'#837a62',w/2-.141,-.064,.29-.027*i,w,.005,.008)
    for x in (-.141,.141):
        with k.tint(RED): k.ball(P,.01,x,-.069,.396,n=6)


def memories(k):
    # Maps and a renewal notice over the door. The centre panel lifts to let a driver through.
    with k.at(0,-L,yaw=180):
        block(k,'#ddd1b6',0,-.017,.014,.72,.04,1.076)
        for s in [-1,1]:
            block(k,IVORY,s*.391,-.042,.015,.061,.084,1.833)
            with k.at(s*.614,0,1.246): notice(k,'DRIVERS' if s<0 else 'HOUSE RULES', GREEN if s<0 else OX)
        block(k,GREEN,0,-.038,.93,.705,.021,.153)
        letters(k,'BE  LUCKY',0,-.055,.97,.068)
        for x in [-.37,.37]: k.ball('gilt',.029,x,-.101,.971)
    for s in [-1,1]:
        with k.at(s*W,0,yaw=-s*90):
            for i in range(19):
                x=(i-9)*.184
                block(k,'#a69b81',x,-.008,.204,.006,.018,.873)
            for x in (-1.153,.07,1.28):
                with k.at(x,0,.777): cab(k)
            for x in [-1.74,-.571,.535,1.745]:
                block(k,'#ac9771',x,-.021,.916,.15,.046,.028,.006)
                k.tube('gilt',[(x,0,.925),(x,-.089,.895),(x,-.114,.917)],.009)
            # One board per wall, then smaller notices and postcards.
            with k.at(-.94*s,0,1.86):
                for i in [-1,0,1]:
                    with k.at(i*.181,-.025,0,roll=i*3):
                        block(k,IVORY,0,0,.002,.171,.015,.21)
                        block(k,BLUE if i else BUTTER,0,-.011,.145,.159,.01,.051)
                        for j in range(4):
                            block(k,OX if j==1 else EDGING,0,-.012,.033+j*.027,.142,.009,.005)
                        with k.tint(RED): k.ball(P,.009,0,-.019,.193,n=6)
            # A little framed strip map of the river, with bridge crossings.
            if s<0:
                with k.at(s*.937,0,1.27):
                    block(k,'#624236',0,-.025,0,.64,.07,.493)
                    block(k,'#e8d198',0,-.067,.027,.586,.02,.435)
                    for i in range(7):
                        x=i*.074-.223
                        k.tube(P,[(x,-.083,.081),(x+.02,-.083,.356)],.004,n=4)
                    path=[(-.273,.243),(-.194,.205),(-.144,.094),(-.07,.085),(-.054,.174),
                          (-.02,.284),(.041,.275),(.10,.193),(.161,.213),(.268,.262)]
                    with k.tint(BLUE): k.trim(P,path,[(-.021,.006),(.021,.006)],y=-.082,caps=False)
                    for i in [1,3,5,7,8]:
                        x,z=path[i]
                        with k.tint(RED): k.plate(P,circle(.011,8,x,z),y=-.094)
                    letters(k,'RUNS   1 - 320',0,-.087,.383,.038,OX)
            # Marks of successive repainting below the top rail.
            for j in range(8):
                x=k.random.uniform(-1.98,1.98)
                block(k,'#c4b598',x,-.011,1.042,.025+j*.005,.027,.005)

    # Reading pile on the narrow returns, and enamel pegs for coats.
    for s in [-1,1]:
        with k.at(s*.65,-2.817):
            block(k,'#845d3b',0,0,.698,.405,.575,.04,.012)
            for y in [-.214,.2]:
                k.tube(BLACK,[(s*.217,y,.454),(-s*.133,y,.692)],.015)
            for i in range(5 if s==1 else 3):
                book(k,.012*sin(i),.019*cos(i),.738+i*.05,.265,.36,.05,
                     [RED,BLUE,GREEN,EDGING,OX][i],i*6-10)
            mug(k,-s*.069,.017,.738+(.25 if s==1 else .15),RED if s>0 else BLUE)
        for i in range(7):
            y=-1.865+i*.353
            with k.tint('#9e5036'):
                k.tube(P,[(s*.805,y,.467),(s*.805,y,.733)],.005,n=5)
            with k.tint('#b06d44'): k.ball(P,.011,s*.799,y,.609,n=6)
            k.tube('gilt',[(s*.22,y,.71),(s*.22,y+.042,.71)],.009,n=6)
    # A customer's side of the counter, complete with change and a small service bell.
    with k.at(-.249,.855,.94):
        k.lathe(BLACK,[(.045,0),(.048,.009),(.046,.018),(.033,.023)],n=16)
        k.lathe('gilt',[(.043,.021),(.041,.039),(.028,.052),(.009,.058),(.007,.071),(.012,.074),(0,.078)],n=16)
    with k.at(.317,.826,.94,yaw=-14):
        for i in range(5):
            with k.at(z=.002*i,yaw=3*i): block(k,'#ecdfac',0,0,0,.146,.096,.002)
        for i in range(4): block(k,'#54534a',0,i*.013-.026,.011,.119,.003,.002)
    # Service board is suspended from the shelf on two swinging hooks.
    for x in [-.747,-.384]:
        k.tube('gilt',[(x,.918,1.869),(x,.918,1.944),(x,1.004,1.944)],.007)
    # Fluted sugar dispenser and a spoon jar.
    with k.at(-.38,-.778,.746):
        with k.tint('#ede2c7'): k.lathe(P,[(.038,0),(.046,.027),(.04,.101),(.033,.121)],n=12,angle=15)
        k.lathe(METAL,[(.041,.112),(.038,.132),(.022,.146),(.006,.149),(.006,.18),(0,.18)],n=12)
    with k.at(.387,-.25,.746):
        mug(k,0,0,0,IVORY,165)
        for i in range(3):
            with k.at(roll=(i-1)*17):
                k.tube(METAL,[(0,0,.015),(0,0,.158)],.004,5)
                k.ball(METAL,.012,z=.151,squash=1.5)


def radio(k):
    # A battery portable under a row of old paperbacks, opposite the cooker.
    with k.at(-.675,1.681,1.456,yaw=86):
        block(k,'#632f23',0,0,0,.361,.148,.224,.021)
        block(k,'#dbc8a2',0,-.073,.023,.328,.02,.173,.012)
        block(k,'#181e21',-.062,-.086,.032,.193,.009,.15)
        for i in range(12):
            block(k,'#c79862',-.062,-.095,.039+i*.012,.188,.011,.005)
        block(k,'#434842',.097,-.091,.108,.104,.016,.07)
        for i in range(10):
            block(k,IVORY,.061+.008*i,-.101,.12,.002,.007,.012*(i%2+1))
        block(k,RED,.119,-.102,.118,.005,.005,.049)
        for x in [.067,.125]:
            k.tube(BLACK,[(x,-.081,.064),(x,-.121,.064)],.024)
            k.tube('aluminium',[(x,-.121,.064),(x,-.126,.064)],.016)
        k.tube(BLACK,[(-.119,0,.209),(-.119,0,.266),(.119,0,.266),(.119,0,.209)],.011)
        k.tube(METAL,[(.154,.035,.217),(.307,.085,.573)],.003)
        letters(k,'AM',.078,-.105,.15,.012)


def finishings(k):
    # Turn glass-sized bare highlights into short, dark contact shadows.
    for x,y,r in [(.573,1.043,.147),(.082,.864,.049),(-.249,.855,.051),(.263,1.085,.08)]:
        with k.tint('#66422b'): k.floor(P,circle(r,16,x,y),z=.941)
    for i,(s,y) in enumerate(SEATS):
        with k.tint('#ad9266'):
            k.floor(P,circle(.045,16,s*.379,y+(.137 if i==4 else .075)),z=.747)
    # The driver's paper, folded round a rent envelope over the table bridge.
    with k.at(.118,-1.696,.746,yaw=-9):
        book(k,0,0,0,.164,.217,.014,'#ddd9c3',0)
        block(k,RED,0,.077,.015,.151,.044,.002)
        with k.at(0,0,.018,tilt=-90): letters(k,'LATE CITY',0,0,.066,.021)
        block(k,'#394448',-.031,.012,.015,.088,.069,.002)
        for j in range(11):
            block(k,'#77776f',.047,.045-.007*j,.015,.049,.003,.002)
        for i in range(3):
            for j in range(8):
                block(k,'#81817c',(i-1)*.05,-.029-.008*j,.015,.043,.003,.002)
        block(k,'#d0ac65',.049,-.031,.019,.092,.107,.005)
        with k.at(.05,-.033,.025,tilt=-90): letters(k,'RENT',0,-.001,-.011,.022,'#4f3922')
    # Bric-a-brac from a cab being sold. A key with a worn leather fob.
    with k.at(-.353,-.306,.746,yaw=-19):
        k.tube(METAL,[(x,y,.006) for x,y in circle(.022,14)],.003,n=5,closed=True)
        block(k,'#432d24',0,.054,.002,.044,.072,.011,.004)
        k.tube('gilt',[(0,-.02,.007),(.012,-.093,.007)],.006,n=6)
        for i in range(3): block(k,BUTTER,.014,-.076-.008*i,.003,.025,.005,.008)
    # Patch repaired with another colour of vinyl. A scarf over a peg at the door.
    with k.at(-W,-1.7,yaw=90):
        block(k,'#643b28',0,-.084,.493,.226,.008,.135,.004)
        for i in range(10): block(k,EDGING,-.1+.021*i,-.09,.604,.012,.007,.004)
    with k.at(W,-1.744,yaw=-90):
        for i in range(2):
            with k.at(.037*i,-.121-i*.041,.917-i*.012):
                for j in range(13):
                    z=.027*j
                    with k.tint(RED if j%4==1 else '#243f56'):
                        k.grid(P,[[(x,-.01*cos(x*120)-.014*u,-u) for x in [-.052,-.023,0,.028,.052]] for u in (z+.027,z)])
                for j in range(7): block(k,IVORY,-.046+.015*j,-.01,-.389,.007,.01,.044)
    # Hinged tip-up bench, end support rails and brass stiles in the cushion seams.
    for s in [-1,1]:
        block(k,'#52261b',s*.286,-2.209,.458,.007,.423,.009)
        k.tube(METAL,[(s*.286,-2.396,.471),(s*.286,-2.406,.793)],.007)
        for y in [-1.793,-1.662]:
            k.tube(METAL,[(s*.224,y,.737),(s*.224,y+.065,.737)],.009)
    radio(k)


def room(k):
    block(k,'#5d554a',0,0,-2,1.97,6.58,2)
    if k.lod==2:
        block(k,'#cec4ac',0,0,-.008,1.77,6.38,.016)
    else:
        for x in range(-2,3):
            for i in range(16):
                block(k,CREAM if (3*x+i)%5 else '#d0c7b5',.354*x,(i-7.5)*.399,-.012,.349,.393,.02)
    block(k,CREAM,0,0,2.26,1.97,6.58,.095)
    for a in [0,180]:
        with k.at(yaw=a):
            with k.at(0,L): lining(k,W,1,True)
            with k.at(-W,0,yaw=90): lining(k,L,7,False)
    k.flood(0,-2.05,2.105,(0,-.92,.701),3100,87)
    k.flood(0,.10,2.097,(0,-1.08,.71),3100,62)
    k.flood(-.125,-.57,2.109,(.17,.95,1.34),3040,185)
    k.flood(.175,-.31,2.109,(-.56,.95,1.56),3090,86)
    k.flood(-.2,1.195,2.052,(.08,2.95,1.24),3200,166)
    k.flood(.14,-1.857,2.05,(0,-3.12,1.36),3150,86)
    for y in (-1.77,.12,2.22):
        block(k,EDGING,0,y,2.184,1.455,.123,.081,.012)
        k.box('clock-face',(-.687,.687),(y-.053,y+.053),(2.139,2.189),.012)
        k.flood(0,y,2.11,(0,y,.703),3100,47)
        for s in [-1,1]:
            k.flood(-s*.54,y,2.102,(s*.86,y,1.485),3260,102)


def build(k):
    with k.at(z=DECK,yaw=TURN), k.shade(.92):
        with k.label('lining'): room(k)
        with k.label('mess'): mess(k)
        with k.label('galley'):
            galley(k)
            kitchen(k)
        with k.label('tea'): tableware(k)
        with k.label('licences'): pictures(k)
        if not k.lod:
            with k.label('keepsakes'):
                memories(k)
                finishings(k)


export(site,build,'Separate interior set. Load instead of the street model. gltf.scene.userData.anchors has position and target for seat-1 through seat-5, counter and camera.')
anchors(site,place(z=DECK,yaw=TURN),MARKS)
