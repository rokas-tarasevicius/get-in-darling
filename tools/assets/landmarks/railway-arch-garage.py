"""Vincent's, Druid Street, Bermondsey. A fictional business under a real viaduct.

OSM w166963353 is one piece. Its 114.42 m street face (bearing 309.1°)
runs from 533640.00,179664.45 to 533551.24,179736.67. The returning
wall skews 16.9 m over the 44.5 m depth. The garage occupies the three
central bays. The adjoining closed units keep the rest of the viaduct intact.

DSM deck 7.5 m, parapet 9.45, steelwork at x -15.7 reaching 14.1.
Geograph 8082111 taken square on Druid Street gives a pitch of about 4.3
pedestrian doors, hence 13 bays at 8.80 m, 7.72 m clear span, 3.29 m spring,
5.55 m crown, 4.24 x 3.50 shutters. The pavement rises .75 m along the row.
Lift sized to vehicle/spec.ts, 4.88 x 1.89 m, 1.606 track, wheelbase 2.99.
"""
from lib import *
from scene_marks import anchors

ID='w166963353'
site=Site('railway-arch-garage', 'Vincent’s • Druid Street arches',533581.73,179683.50,replaces=[ID],radius=85)
TURN=140.86758
FACE=place(yaw=TURN) @ place(0,-22)
PITCH=114.42/13
END=PITCH*6.5
WIDTH,R,SPRING,CROWN=7.72,3.86,3.29,5.55
DECK,BACK=7.52,14.55
FOOT=min(-2.6,site.lowest(site.outline(ID))-1.5)
B,I,P,S='brick-stock','iron-black','paint','steel'
INK,BLUE,GREEN,RED,YELLOW,CREAM='#252d33','#345066','#27574f','#9d3025','#d89f30','#ece1ca'
MARKS={'cab-on-ramp':((0,6.75,1.02),(0,3,1.02)),
       'mechanic':((1.78,4.42,.145),(.33,2.21,.145)),
       'camera':((-1.65,.82,1.55),(.22,6.08,1.62))}


def box(k,col,x,y,z,w,d,h,b=0):
    with k.tint(col): k.box(P,(x-w/2,x+w/2),(y-d/2,y+d/2),(z,z+h),b)


def opening(k):
    return arch(WIDTH,CROWN+.76,'segment',CROWN-SPRING,n=k.pick(18,9,4),z=-.76)


def letters(k,col,words,x,z,h,y,depth=.014):
    with k.tint(col):
        k.text(P,words,x,z,h,depth,y)


def condenser(k,x):
    box(k,'#d2ccba',x,.071,3.14,.874,.463,.678,.026)
    if k.lod: return
    with k.at(x-.086,-.168,3.487,tilt=90):
        k.lathe('asphalt',[(.29,-.026),(.29,.018),(0,.018)],n=24)
        for r in [.066,.156,.24,.285]:
            k.tube('aluminium',[(u,v,.031) for u,v in circle(r,24)],.008,4,closed=True)
        for j in range(-8,9):
            w=sqrt(.282**2-(j*.032)**2)
            k.tube('aluminium',[(-w,j*.032,.035),(w,j*.032,.035)],.006,4)
    for s in [-1,1]:
        k.box(S,(x+s*.277-.034,x+s*.277+.034),(-.154,.36),(3.085,3.153))
    box(k,BLUE,x+.315,-.167,3.565,.142,.02,.073)


def sign(k):
    if not k.lod:
        k.text('clock-face',"V I N C E N T ' S",0,3.68,.283,.033,-.131)
        return
    # Broad strokes are enough to keep the name legible as detail drops.
    for i,stroke in enumerate([
        '06 20 46', '26 20', '00 06 40 46', '46 06 00 40',
        '46 06 00 40 / 03 33', '00 06 40 46', '06 46 / 26 20',
        '26 15', '46 06 03 43 40 00'
    ]):
        for group in stroke.split(' / '):
            points=[np.array([(i-4)*.346+(int(a)-2)*.047,3.679+int(b)*.047])
                    for a,b in group.split()]
            for a,b in zip(points,points[1:]):
                v=unit(b-a)*.018
                n=np.array([-v[1],v[0]])
                k.plate('clock-face',[a-n-v,b-n+v,b+n+v,a+n-v],y=-.133-k.air)


def shutter(k,index):
    rise=.0067*PITCH*index
    colour=[INK,'#455768','#514d48','#354b4a'][index%4]
    # Independent side door and glazed fanlight in the painted infill.
    with k.tint(INK):
        k.extrude(P,opening(k),(.35,.59),holes=[rect(4.34,4.16,0,-.61)] if not index else [],skip='')
    glass=[(x*.945,z-.078) for x,z in opening(k)[2:] if z>3.93]
    k.plate('glass-window',glass,y=k.pick(.285,.265,.205),win=61+index)
    for s in (-1,1):
        box(k,INK,2.22*s,.255,-.67,.163,.35,4.38)
    box(k,INK,0,.248,3.529,4.62,.392,.37)
    if index:
        box(k,colour,0,.232,-.68,4.33,.14,4.22)
        if not k.lod:
            with k.tint(colour):
                k.grid(P,[[(x,y,h) for x in [-2.136,2.136]]
                          for i in range(40) for y,h in [(.092,3.53-.1*i),(.121,3.507-.1*i),(.121,3.442-.1*i)]],flip=True)
            box(k,INK,0,.071,rise+.067,4.38,.128,.084)
    else:
        box(k,RED,0,.283,3.424,4.35,.17,.148)
        box(k,RED,0,-.041,3.535,4.686,.185,.532,.024)
        sign(k)
        for s in [-1,1]:
            for dz in (0,.11):
                box(k,CREAM,1.97*s,-.145,3.706+dz,.455,.034,.042)
        if k.lod<2:
            for x in [-1.525,0,1.525]:
                k.tube(I,[(x,.144,4.248),(x,-1.169,4.248),(x,-1.228,4.22),(x,-1.228,4.14)],.031)
                k.lathe(I,[(.167,0),(.083,.112),(.064,.158),(0,.158)],x,-1.228,4.062,n=10)
                k.ball('clock-face',.069,x,-1.228,4.055,8)
        for x in [-1.525,0,1.525]:
            k.flood(x,-1.228,4.006,(x,0,3.38),3060,43)
        k.flood(-.432,8.704,4.331,(-1.347,11.677,.901),3990,836)
        k.flood(-1.15,2.679,4.441,(.63,4.598,1.413),3860,729)
    if k.lod==2:
        if not index or index%3==2: condenser(k,3.043)
        if index%3!=1: condenser(k,-3.043)
        return
    for i in range(-4,5):
        x=i*.72
        box(k,INK,x,.213,3.794,.056,.146,1.709-4.425+sqrt(4.425**2-x*x))
    box(k,INK,0,.191,3.839,6.756,.135,.133)
    box(k,'#141a1c',-2.947,.276,-.43,1.026,.094,2.576+rise)
    box(k,colour,-2.947,.186,rise+.091,.872,.099,1.95)
    k.box('concrete',(-3.64,3.64),(-.12,.54),(FOOT,rise+.089),.016)
    if not index or index%3==2: condenser(k,3.043)
    if index%3!=1: condenser(k,-3.043)
    if k.lod: return
    for s in [-1,1]:
        box(k,INK,-2.947+s*.469,.16,rise+.08,.065,.148,2.057)
        for i in range(32):
            box(k,'#293239',s*3.05,.342,.10*i+.049,1.539,.055,.024)
    if index and abs(index)==1:
        # A pair of painted chevrons pick out the two shutters belonging to the shop.
        for dz in [1.023,1.211]:
            with k.tint(CREAM if dz<1.1 else RED):
                k.plate(P,[(-2.137,dz),(-1.487,dz),(-1.099,dz+.31),(1.088,dz+.31),
                           (1.476,dz),(2.137,dz),(2.137,dz+.123),(1.515,dz+.123),
                           (1.126,dz+.433),(-1.133,dz+.433),(-1.522,dz+.123),(-2.137,dz+.123)],y=.07)
        letters(k,CREAM,'V   /   8 7',0,1.954,.263,.075)
    k.tube('aluminium',[(-2.624,.13,1.21+rise),(-2.624,.071,1.21+rise),(-2.76,.071,1.21+rise)],.016)
    box(k,BLUE,3.955,-.06,2.943,.56,.15,.259,.012)
    letters(k,CREAM,str(87-index),3.955,2.997,.144,-.133)
    box(k,INK,3.035,.25,1.073,.983,.224,1.376,.027)
    if abs(index)<=1:
        if not index:
            words=['TAXI','REPAIRS','& MOT']
        elif index<0: words=['PARTS','+','SALES']
        else: words=['TYRES','+','TRIM']
        for i,word in enumerate(words):
            letters(k,YELLOW if i==0 else CREAM,word,3.035,2.087-.344*i,.165,.139)
        for z in (1.25,2.325): box(k,RED,3.035,.129,z,.74,.04,.042)
    else:
        for s in [-1,1]:
            box(k,colour,3.035,.119,1.255 if s==1 else 1.831,.726,.058,.444)


def tubs(k,seed):
    rng=random.Random(seed)
    for z in range(5):
        k.box('timber',(-.42,.42),(-.354,.354),(.112*z+.10,.112*z+.201),.01)
    k.box('asphalt',(-.387,.387),(-.32,.32),(.599,.658))
    for i in [-1,1]:
        k.box('timber',(i*.322-.064,i*.322+.064),(-.31,.31),(-.2,.12))
    main=(rng.uniform(-.1,.1),0,1.54)
    k.tube('timber',[(0,0,.62),main,(.084,0,2.79)],[.076,.046,.011])
    for i in range(9):
        x,y=rng.uniform(-.543,.543),rng.uniform(-.271,.275)
        z=rng.uniform(2.32,3.17)
        k.tube('timber',[main,(x*.92,y,2.164),(x,y,z)],[.035,.021,.008],4)
        for j in range(6):
            with k.tint(rng.choice(['#788142','#566631','#4d5d34'])):
                k.ball(P,.064,x+rng.uniform(-.076,.076),y,z-rng.random()*.17,4,.48)


def arcade(k,index):
    ring=opening(k)
    with k.soot(.335+.033*(index%3)):
        k.extrude(B,rect(PITCH,7.05-FOOT,0,FOOT),(0,.468),[ring],skip='')
    if k.lod<2:
        with k.soot(.36):
            k.trim(B,ring[2:],[(0,0),(0,.083),(.355,.083),(.355,0)])
        if not k.lod:
            # Radial jointing stands out against the level courses of stock.
            for a,b in zip(ring[2:],ring[3:]):
                tangent=unit(np.subtract(b,a))
                norm=tangent[1],-tangent[0]
                start,end=np.add(a,np.multiply(norm,.012)),np.add(a,np.multiply(norm,.345))
                with k.shade(.38):
                    k.plate('stone-dark',[start,start+tangent*.012,end+tangent*.012,end],y=-.102)
        if index<6:
            x=PITCH/2
            with k.soot(.322):
                k.box(B,(x-.848,x+.848),(-.342,.116),(6.286,9.178))
                k.box('stone-dark',(x-.853,x+.853),(-.386,.036),(6.127,6.31))
                k.box('stone-dark',(x-.917,x+.917),(-.408,.102),(9.126,9.334))
            k.tube(S,[(x,-.056,5.974),(x,-.056,3.681),(x-.084,-.056,3.585),(x-.84,-.056,3.585),(x-.84,.36,3.585)],.045)
    if k.lod==2 and index<6:
        x=PITCH/2
        with k.soot(.322): k.box(B,(x-.85,x+.85),(-.561,.083),(6.187,9.115))
    shutter(k,index)
    if not k.lod and index in (-2,-1,0,2):
        with k.at(PITCH/2,-.485,.0067*PITCH*index): tubs(k,index)


RUBBER,BODY,SILVER='#161a1e','#25292d','#adbac0'


def tyre(k,hub=False):
    with k.tint(RUBBER):
        k.lathe(P,[(.174,-.093),(.285,-.093),(.34,-.067),(.34,.073),
                   (.294,.107),(.188,.107),(.174,.083),(.174,-.093)],n=k.pick(24,12,8))
    if hub:
        k.lathe(S,[(0,-.084),(.179,-.084),(.203,.091),(.18,.118),(0,.118)],n=16)
        k.lathe(I,[(.084,.111),(.092,.127),(0,.127)],n=12)
        for x,y in circle(.123,6):
            k.lathe('aluminium',[(.017,.116),(.017,.135),(0,.135)],x,y,n=6)


def donor(k):
    # Saw cut behind the front doors. The bulkhead ends over a trestle.
    def section(w,front,rear,z):
        return [(x,y,z) for x,y in [(-w+.109,front),(w-.109,front),(w,front+.115),
                                     (w,rear),(-w,rear),(-w,front+.115)]]

    def panel(col,*rings):
        with k.tint(col): k.loft(P,[section(*q) for q in rings],angle=29)

    box(k,BODY,0,.216,.236,1.351,1.692,.238)
    panel(BODY,(.782,-.263,1.141,.358),(.834,-.193,1.141,1.089),(.79,-.152,1.141,1.14))
    panel(BODY,(.517,-1.265,.041,.438),(.47,-1.217,.044,1.008),(.439,-1.117,.057,1.095))
    panel('#405664',(.772,-.154,1.125,1.119),(.708,.152,1.125,1.686))
    panel(BODY,(.763,.086,1.145,1.666),(.743,.124,1.145,1.732),(.629,.202,1.145,1.804))
    box(k,YELLOW,0,.368,1.778,.447,.194,.123,.031)
    letters(k,INK,'TAXI',0,1.804,.077,.271)
    box(k,BODY,0,-1.287,.307,1.804,.172,.149,.035)
    box(k,INK,0,-1.386,.284,.521,.051,.134)
    box(k,SILVER,0,-1.268,.478,.857,.105,.542,.045)
    box(k,'#0e1316',0,-1.321,.51,.788,.064,.456,.03)
    if not k.lod:
        for i in range(-9,10):
            box(k,SILVER,i*.039,-1.357,.525,.014,.027,.422)
        letters(k,CREAM,'K 321',0,.312,.074,-1.41)
        box(k,SILVER,0,-.695,1.084,.018,.876,.021)
    for s in [-1,1]:
        with k.at(.786*s,-.657,.34,roll=90*s):
            tyre(k,True)
        with k.tint(BODY):
            # Radiused wing over the front tyre, flaring out at the lamp.
            with k.at(.708*s,0,0,yaw=90):
                p=[(-1.212,.335),(-1.212,.821),(-1.151,.916),(-.957,.946),
                   (-.182,.981),(.041,.867),(.036,.314),(-.267,.314)]
                for a in np.linspace(0,pi,13):
                    p.append((-.657+.39*cos(a),.34+.39*sin(a)))
                k.extrude(P,p,(-.225,.225),skip='',bevel=.022)
        with k.at(.69*s,-1.21,.744,tilt=90):
            k.lathe(S,[(.138,-.021),(.149,.034),(.126,.065),(0,.065)],n=16)
            with k.tint('#e4ddbe'):
                k.lathe(P,[(.11,.046),(.115,.068),(.097,.086),(0,.101)],n=16)
        box(k,YELLOW,s*.811,-1.227,.517,.121,.049,.078)
        box(k,INK,s*.772,.007,.268,.169,2.281,.12)
        box(k,BODY,s*.731,1.061,1.082,.126,.158,.625)
        k.tube(I,[(s*.741,-.125,1.135),(s*.66,.163,1.69)],.055,6)
        k.tube(S,[(s*.825,-.178,1.064),(s*.825,1.14,1.064)],.013,6)
        box(k,SILVER,s*.836,.804,.966,.024,.172,.03)
        box(k,RED,.535*s,.988,0,.182,.311,.232)
        box(k,BODY,s*.907,.012,1.17,.178,.086,.12,.018)
        k.tube(I,[(s*.777,.069,1.127),(s*.92,.019,1.188)],.019)
    k.tube(I,[(0,-.177,1.113),(0,.141,1.709)],.023)
    box(k,INK,0,1.141,.419,1.464,.056,1.242)
    box(k,RED,0,.954,.192,1.743,.24,.081)


def tool_chest(k):
    box(k,RED,0,-.436,.272,1.337,.719,.876,.046)
    box(k,INK,0,-.437,1.129,1.379,.744,.063,.015)
    if k.lod:
        box(k,INK,0,-.436,.145,1.08,.61,.132)
        return
    for x in [-.491,.491]:
        for y in [-.709,-.18]:
            with k.at(x,y,.237,tilt=-90):
                k.lathe(I,[(0,-.04),(.092,-.04),(.092,.04),(0,.04)],n=10)
    for j in range(6):
        box(k,'#771e19',0,-.796,.317+j*.13,1.191,.021,.105)
        box(k,SILVER,0,-.824,.384+j*.13,1.15,.039,.032)
    k.tube(S,[(-.623,-.217,1.059),(-.768,-.217,1.059),(-.768,-.699,1.059),(-.623,-.699,1.059)],.02)


def workbench(k):
    box(k,'#a67c4e',0,-.457,1.012,3.06,.903,.088,.021)
    box(k,BLUE,0,-.456,.306,2.984,.849,.116)
    for x in [-1.418,1.418]:
        for y in [-.805,-.101]: box(k,BLUE,x,y,.14,.097,.101,.911)
    box(k,'#855930',0,-.085,1.174,2.938,.117,1.584)
    box(k,INK,0,-.154,1.222,2.848,.048,1.48)
    box(k,BLUE,0,-.211,2.742,3.047,.437,.083)
    if k.lod: return
    k.box('clock-face',(-1.29,1.29),(-.371,-.279),(2.693,2.755))
    for z in (2.347,2.413):
        box(k,'#60574e',0,-.201,z,2.723,.069,.043)
    for i in range(11):
        x=-1.262+i*.115
        h=.42-i*.016
        k.tube('aluminium',[(x,-.207,2.472-h),(x,-.207,2.472)],.017)
        k.tube(S,[(x-.039,-.207,2.53),(x-.03,-.207,2.478),(x,-.207,2.457),
                  (x+.03,-.207,2.478),(x+.039,-.207,2.53)],.014)
        k.tube(S,[(u,-.207,z) for u,z in circle(.029,9,x,2.462-h)],.012,4,closed=True)
    for i in range(7):
        x=.086+i*.083
        box(k,RED if i%3 else YELLOW,x,-.219,2.289,.046,.069,.18,.01)
        k.tube(S,[(x,-.219,2.021),(x,-.219,2.303)],.011)
    for x in [.803,1.075,1.307]:
        box(k,'#c59457',x,-.214,1.961,.039,.05,.456)
        box(k,SILVER,x,-.228,2.36,.19,.095,.11,.016)
    for n in range(8):
        c=[BLUE,'#a7adb4',YELLOW,RED][n%4]
        with k.tint(c):
            k.lathe(P,[(.054,0),(.054,.213),(.04,.232),(0,.232)],.338+n*.143,-.551,1.1,n=8)
        k.lathe(I,[(.033,.218),(.033,.266),(0,.266)],.338+n*.143,-.551,1.1,n=8)
    for i in range(9):
        x=(i-4)*.305
        box(k,BLUE if i%2 else RED,x,-.26,1.398,.281,.324,.194)
        box(k,CREAM,x,-.425,1.452,.137,.013,.075)
    for i in range(4):
        box(k,'#9b7a52',-.986+.656*i,-.436,.42,.607,.594,.394)
        box(k,'#c5a774',-.986+.656*i,-.437,.42,.073,.615,.407)
    # Bench vice, screw and tommy bar.
    box(k,BLUE,-.923,-.826,1.1,.181,.331,.196,.012)
    for y in [-.722,-.964]:
        box(k,BLUE,-.923,y,1.218,.215,.085,.147,.016)
        box(k,SILVER,-.923,y,1.317,.219,.099,.048)
    k.tube(S,[(-.923,-1.083,1.198),(-.923,-.893,1.198)],.043)
    k.tube(S,[(-.923,-1.059,1.019),(-.923,-1.059,1.335)],.013)


def rack(k):
    for x in [-1.2,1.2]:
        for y in [-.681,-.073]: box(k,BLUE,x,y,.135,.078,.078,2.681)
    for j in range(4):
        box(k,'#96724d',0,-.38,.27+.72*j,2.502,.755,.092)
        if k.lod: continue
        for i in range(5):
            x=(i-2)*.455
            z=.362+.72*j
            if (j+i)%3==1:
                for dx in [-.109,.109]:
                    col=RED if i%2 else BLUE
                    box(k,col,x+dx,-.514,z,.179,.273,.342,.024)
                    box(k,YELLOW,x+dx,-.66,z+.064,.116,.02,.171)
                    box(k,INK,x+dx,-.575,z+.331,.096,.078,.062)
            else:
                box(k,'#9d805b',x,-.399,z,.42,.579,.311+.063*(i%3))
                box(k,CREAM,x-.059,-.694,z+.155,.212,.022,.089)


def brew(k):
    # Tea things live on a shelf above a battered filing cabinet.
    box(k,'#567468',0,-.36,.145,1.337,.636,.9,.025)
    box(k,'#d8cfb2',0,-.394,1.041,1.396,.757,.066,.021)
    if k.lod: return
    for s in [-1,1]:
        for z in [.176,.602]:
            box(k,'#6f9080',s*.325,-.688,z,.599,.05,.391,.008)
            box(k,SILVER,s*.325,-.729,z+.241,.214,.068,.051)
    with k.at(-.347,-.413,1.107,yaw=25):
        k.lathe(I,[(0,0),(.148,0),(.145,.042),(0,.042)],n=20)
        k.lathe('aluminium',[(.136,.042),(.14,.103),(.107,.224),(.084,.231),(0,.231)],n=20)
        k.lathe(I,[(.084,.225),(.09,.245),(.036,.258),(.025,.286),(0,.286)],n=16)
        k.tube(S,[(.095,0,.088),(.168,0,.151),(.198,0,.206),(.237,0,.228)],
               [.057,.039,.031,.034],12)
        k.tube(I,[(.12,0,.077),(.178,0,.135),(.15,0,.324),(.075,0,.385),
                  (-.079,0,.385),(-.141,0,.323),(-.135,0,.119)],.018,6)
        k.tube(I,[(-.089,.019,.023),(-.226,.06,.013),(-.312,.233,.016),(-.22,.425,.022)],.009,5)
    for i,col in enumerate((CREAM,RED,BLUE)):
        with k.at(.063+.165*i,-.581+.065*(i%2),1.108,yaw=i*42+22),k.tint(col):
            k.lathe(P,[(.04,0),(.052,.113),(.045,.113),(.038,.027),(0,.027)],n=16)
            k.tube(P,[(.044,0,.027),(.08,0,.031),(.091,0,.069),(.071,0,.091),(.042,0,.091)],.009)
            if i==1:
                with k.tint('#a16a40'): k.floor(P,circle(.044,16),z=.082)
    for i,col in enumerate((YELLOW,GREEN,RED)):
        with k.at(.115+.168*i,-.202,1.107),k.tint(col):
            k.lathe(P,[(.074,0),(.074,.187),(.076,.197),(0,.197)],n=14)
            k.lathe(S,[(.076,.188),(.076,.212),(0,.212)],n=14)
            letters(k,CREAM,('TEA','DECAF','SUGAR')[i],0,.072,.025,-.074)


def poster(k,n):
    # Hand-drawn posters, radiator against sunburst and a wheel in motion.
    box(k,CREAM,0,-.023,0,.848,.052,1.15)
    box(k,[RED,BLUE][n],0,-.051,.184,.793,.023,.942)
    if k.lod: return
    if n==0:
        with k.tint(YELLOW): k.plate(P,circle(.301,28,0,.726),y=-.076)
        box(k,INK,0,-.088,.195,.443,.034,.461,.016)
        for i in range(-5,6):
            box(k,CREAM,.034*i,-.105,.234,.014,.022,.361)
        for s in [-1,1]:
            with k.tint(CREAM): k.plate(P,circle(.068,16,s*.295,.462),y=-.109)
        letters(k,INK,'CAB   CLUB',0,.048,.085,-.062)
    else:
        with k.tint('#19191a'): k.plate(P,circle(.308,28,0,.658),y=-.073)
        with k.tint(CREAM):
            for z in [.276,.378,.476]: k.plate(P,rect(.531,.023,-.085,z),y=-.093)
            k.plate(P,circle(.185,28,0,.658),y=-.109)
        with k.tint(RED): k.plate(P,circle(.149,28,0,.658),y=-.124)
        letters(k,INK,'CHECK PSI',0,.048,.084,-.062)


def odds_and_ends(k):
    # Clipboard and a sheaf of job cards, pinned askew near the kettle.
    with k.at(-3.721,3.147,1.857,yaw=90):
        box(k,'#815132',0,0,0,1.081,.077,.788)
        for i in range(3):
            for j in range(2):
                with k.at(-.314+.31*i,-.043-.014*j,.073+.312*j,roll=8*cos(i*3+j)):
                    box(k,[CREAM,'#eed58c','#b1d0d6'][(i+j)%3],0,0,0,.237,.018,.284)
                    for t in range(4):
                        box(k,BLUE,-.025,-.014,.044+.042*t,.14,.012,.008)
                    k.ball(P,.016,0,-.023,.246,6)
        box(k,'#b8b8a4',-.388,-.018,-.436,.231,.087,.128)
        for i in [-1,1]:
            box(k,INK,-.388+.052*i,-.079,-.398,.03,.046,.041)
        k.tube(I,[(-.438,-.103,-.359),(-.514,-.117,-.656),(-.718,-.121,-.719),
                  (-1.22,-.207,-.722),(-1.62,-.192,-.727)],.011)
    # Tall gas bottles on a two-wheeled trolley, line and pressure dials.
    with k.at(-3.059,11.708,yaw=41):
        box(k,INK,0,0,.185,.618,.429,.051)
        k.tube(S,[(-.247,.121,.213),(-.247,.121,1.566),(.247,.121,1.566),(.247,.121,.213)],.028)
        for side,col in [(-1,'#76322b'),(1,'#397267')]:
            x=side*.139
            with k.tint(col):
                k.lathe(P,[(.118,.235),(.118,1.297),(.097,1.356),(.046,1.39),(.046,1.454),(0,1.454)],x,n=16)
            k.tube('gilt',[(x,0,1.433),(x,0,1.521),(x,-.086,1.521)],.019)
            with k.at(x,-.074,1.521,tilt=90):
                k.lathe(S,[(.063,0),(.063,.042),(0,.042)],n=12)
                with k.tint(CREAM): k.floor(P,circle(.051,12),z=.053)
            with k.at(.263*side,.065,.246,roll=90):
                k.lathe(I,[(0,-.04),(.104,-.04),(.104,.04),(0,.04)],n=12)
        k.tube(I,[(u,-.129,v) for u,v in circle(.222,20,0,1.035)],.023,6,closed=True)
        k.tube(I,[(-.123,-.031,1.459),(-.244,-.232,1.205),(-.192,-.13,.933)],.018)
    # Branches of the same galvanised conduit pick up both work lights.
    for s in [-1,1]:
        k.tube(S,[(3.661*s,.517,2.941),(3.661*s,14.54,2.941)],.032,6)
        for y in (1.073,4.863,8.239,11.339,14.004):
            box(k,'#858078',3.68*s,y,2.861,.213,.159,.154,.021)
            k.tube(S,[(3.677*s,y,2.934),(3.677*s,y,1.457)],.021,6)
            box(k,'#78766e',3.68*s,y,1.391,.18,.133,.177,.018)
    # Extinguisher by the shutter.
    with k.at(2.497,.784,.15):
        with k.tint(RED):
            k.lathe(P,[(.109,0),(.109,.494),(.074,.556),(.035,.557),(.035,.606),(0,.606)],n=16)
        with k.tint(CREAM): k.lathe(P,[(.111,.269),(.111,.439)],n=16)
        k.tube(I,[(0,0,.609),(-.126,0,.652),(-.166,0,.592),(-.146,0,.123)],.016)
        box(k,INK,.077,0,.589,.203,.035,.061)


def dressing(k):
    with k.at(-3.679,1.988,yaw=90): brew(k)
    for i in range(2):
        s=i*2-1
        with k.at(3.69*s,2.055,1.697,yaw=-90*s,roll=2*s):
            poster(k,i)
    with k.at(-1.464,14.50,2.447,roll=-3):
        box(k,INK,0,0,0,2.775,.127,.731)
        box(k,RED,0,-.07,.055,2.68,.035,.621)
        letters(k,CREAM,"VINCENT'S",0,.246,.279,-.09)
    if k.lod: return
    odds_and_ends(k)
    # Tyre stack, air line from a reel on the far side, wheel against chest.
    with k.at(3.048,2.477,.491,yaw=16,roll=-79): tyre(k,True)
    with k.at(3.205,11.906):
        for j in range(6):
            with k.at(x=j%2*.048,z=.238+.20*j): tyre(k)
    with k.at(3.732,4.666,1.88,yaw=-90):
        with k.at(0,-.018,0,tilt=90), k.tint(RED):
            k.lathe(P,[(.186,0),(.186,.04),(.135,.055),(.135,.215),(.182,.218),(.182,.261),(0,.261)],n=16)
            k.lathe(I,[(.037,.241),(.037,.271),(0,.271)],n=10)
        with k.tint(YELLOW):
            for i in range(5):
                k.tube(P,[(u,-.09-.028*i,v) for u,v in circle(.16,20)],.014,5,closed=True)
            k.tube(P,[(.156,-.134,0),(.15,-.133,-.39),(.118,-.25,-.926),
                     (.028,-.338,-1.052),(-.116,-.332,-1.072),(-.269,-.203,-.984),
                     (-.287,-.146,-.362)],.014,6)
    for s in [-1,1]:
        # Mark the edges of the service lane, without running through the doors.
        for y in np.arange(1.12,11.12,.81):
            box(k,'#c69a39',s*1.633,y,.147,.086,.601,.008)
        k.tube(S,[(s*1.64,.478,5.215),(s*1.64,14.546,5.215)],.031)
        for y in (4.654,8.846):
            for z in np.arange(.458,1.966,.118):
                box(k,'#6a8293',s*1.349,y-.123,z,.091,.032,.037)
            for dx in [-.154,.154]:
                for dy in [-.154,.154]:
                    k.lathe(S,[(.027,.235),(.027,.261),(0,.261)],1.348*s+dx,y+dy,n=6)
        for j in range(9):
            box(k,'#62281e',s*.807,4.1+.64*j,1.02,.478,.083,.004)
        for j in range(7):
            with k.at(s*.806,3.96,.999,tilt=50):
                box(k,'#752824',0,-.12-.14*j,.02,.452,.047,.019)
    box(k,'#485561',1.348,4.447,1.343,.258,.19,.483,.021)
    for i,c in enumerate((RED,GREEN,YELLOW)):
        with k.at(1.348,4.348,1.717-.136*i,tilt=90), k.tint(c):
            k.lathe(P,[(.044,0),(.044,.028),(0,.028)],n=10)
    # Oversize timing clock above the donor shell.
    with k.at(.081,14.523,4.13,tilt=90):
        k.lathe(I,[(.489,0),(.489,.126),(0,.126)],n=36)
        with k.tint(CREAM): k.floor(P,circle(.45,36),z=.138)
        for j in range(12):
            with k.at(yaw=j*30): box(k,INK,0,.368,.143,.042,.092,.021)
        for size,yaw in [(.261,52),(.339,-126)]:
            with k.at(yaw=yaw): box(k,INK,0,size*.41,.167,.031,size,.028)


def fitout(k):
    dressing(k)
    with k.at(-1.376,12.334,.145,yaw=28),k.label('donor'):
        donor(k)
    with k.at(1.568,14.486):
        rack(k)
    for s in [-1,1]:
        with k.at(s*3.673,6.562,yaw=-90*s):
            workbench(k)
        with k.at(s*3.64,3.766,yaw=-90*s):
            tool_chest(k)
        with k.at(s*3.638,9.661,yaw=-90*s):
            rack(k)
    with k.at(1.486,12.805,.145):
        for i in range(5):
            with k.at(z=.093+i*.202): tyre(k)


def workshop(k):
    # Clear unbroken soffit of the barrel vault, spring to spring.
    ring=opening(k)
    k.grid(B,[[(x,d,z) for x,z in ring[1:]+ring[:1]] for d in [.407,BACK]],level=True)
    k.box('concrete',(-R,R),(.09,BACK),(FOOT,.145))
    for s in [-1,1]:
        box(k,RED,s*.806,6.75,.885,.51,5.55,.135)
        for y in [4.654,8.846]:
            box(k,BLUE,s*1.348,y,.145,.233,.236,1.982)
            box(k,RED,s*1.348,y,.14,.448,.445,.096)
            if k.lod<2:
                box(k,RED,s*1.348,y,2.09,.283,.305,.071)
                box(k,YELLOW,s*1.348,y,.716,.297,.325,.281)
    for y in [4.654,8.846]:
        box(k,BLUE,0,y,.685,2.721,.253,.211)
    if k.lod<2:
        for s in [-1,1]:
            box(k,CREAM,s*1.068,6.75,.952,.029,5.57,.075)
            with k.at(s*.806,3.96,.999,tilt=50):
                box(k,RED,0,-.535,-.086,.512,1.136,.107,.02)
        for side in [-1,1]:
            box(k,'#d2cfb6',side*3.819,7.487,.15,.137,14.12,2.938)
            box(k,BLUE,side*3.731,7.487,.15,.072,14.12,.856)
            box(k,RED,side*3.732,7.487,1.068,.068,14.12,.118)
    for y in (2.82,6.64,10.53,13.34):
        k.box('clock-face',(-1.48,1.48),(y-.067,y+.067),(4.846,4.944))
        if k.lod<2:
            k.box(S,(-1.532,1.532),(y-.115,y+.115),(4.94,5.043))
            for side in [-1,1]:
                k.tube(I,[(side*1.207,y,5.025),(side*1.207,y,5.47)],.022)
        k.flood(0,y,4.774,(0,y,.63),4300,852)
        for side in [-1,1]:
            k.flood(side*.615,y,4.74,(3.449*side,y,1.43),4600,954)



def rear(k):
    # Service yard. The backs of the units sit behind the parapet, with
    # shuttered loading doors and pipes carried on the intermediate piers.
    with k.on((END-.043,44.64),(-40.32,44.43)):
        length=END-.043+40.32
        pitch=length/11
        for j in range(11):
            with k.at((j+.5)*pitch):
                if k.lod==2:
                    with k.shade(.51): k.plate(B,opening(k),y=-.134)
                    continue
                with k.soot(.56):
                    k.trim(B,opening(k)[1:]+opening(k)[:1],
                           [(0,0),(0,.285),(.324,.285),(.324,0)])
                with k.shade(.47): k.plate(B,opening(k),y=-.064)
                box(k,INK,0,-.127,-.7,4.236,.105,4.446)
                box(k,['#546059','#42444a','#3d555d'][j%3],0,-.184,-.7,3.942,.12,4.23)
                k.box(S,(-2.18,2.18),(-.36,-.092),(3.412,3.799))
                if not k.lod:
                    for z in np.arange(.17,3.426,.165):
                        box(k,INK,0,-.243,z,3.945,.036,.034)
                    k.tube(I,[(pitch/2-.203,-.172,-.32),(pitch/2-.203,-.172,6.471),
                              (pitch/2-.203,-.021,6.789)],.093,8)
        with k.soot(.52):
            k.box(B,(0,length),(-.194,.218),(6.636,6.885))
            k.box(B,(0,length),(-.143,.252),(7.32,7.686))


def signal_bridge(k):
    for y in [13.01,35.81]:
        k.box(S,(-15.94,-15.51),(y-.243,y+.243),(7.49,13.91))
    if k.lod==2:
        k.box(S,(-15.98,-15.46),(12.58,36.23),(13.128,14.05))
        return
    for x in (-16.029,-15.423):
        for z in (12.908,13.93):
            k.box(S,(x-.086,x+.086),(12.58,36.23),(z,z+.126))
        for i in range(20):
            y=12.676+i*1.17
            k.tube(S,[(x,y,12.996),(x,y+.585,13.967),(x,y+1.17,12.996)],.066,4)
    k.box(S,(-16.089,-15.35),(12.58,36.23),(12.835,12.964))
    for y in (15.19,21.62,27.16,33.343):
        k.box(I,(-16.26,-15.91),(y-.224,y+.224),(11.874,13.202))
        if not k.lod:
            for z in (12.135,12.542,12.948):
                with k.at(-16.252,y,z,roll=-90):
                    k.lathe(I,[(.174,-.037),(.16,.291),(.132,.297),(.133,.023),(0,.023)],n=12)


def deck(k):
    # The street continues either side of our three bays.
    outline=[(-END,0),(END,0),(END-.043,44.64),(-40.32,44.43)]
    k.prism(B,outline,(7.02,DECK),skip='top')
    k.floor('asphalt',outline,z=DECK)
    with k.soot(.45):
        k.prism(B,[(-END+.38*BACK,BACK),(END,BACK),outline[2],outline[3]],(FOOT,7.02))
    for s in [-1,1]:
        pts=[(s*END,.458),(s*R,.458),(s*R,BACK+.01),
             (END if s>0 else -END+.38*BACK,BACK+.01)]
        with k.soot(.54): k.prism(B,pts,(FOOT,7.02))
    with k.soot(.265):
        k.box(B,(-END,END),(-.146,.653),(6.808,9.164))
    with k.soot(.58):
        k.box('stone-dark',(-END,END),(-.279,.682),(9.11,9.302),.026)
        k.box(B,(-END,END),(-.283,.025),(7.076,7.461))
        k.box('stone-dark',(-END,END),(-.418,.079),(6.96,7.122))
    if k.lod<2:
        k.box(S,(-END,END),(-.562,.12),(8.679,8.841))
        k.tube(S,[(-END,-.083,5.993),(END,-.083,5.993)],.062)
        if not k.lod:
            k.tube(I,[(-END,-.11,5.905),(END,-.11,5.905)],.028)
            for x in np.linspace(-END+.45,END-.45,59):
                k.box(S,(x-.053,x+.053),(-.604,.018),(8.604,8.964))
                k.tube(S,[(x,-.516,8.672),(x,0,8.269)],.047)
    with k.soot(.43): k.box(B,(-40.32,END-.043),(43.94,44.50),(7.44,8.779))
    k.box('concrete',(-40.37,END),(43.801,44.636),(8.779,8.958))
    signal_bridge(k)
    rear(k)


def build(k):
    with k.at(yaw=TURN),k.at(0,-22):
        with k.label('deck'): deck(k)
        for i in range(-6,7):
            with k.at(i*PITCH), k.label('garage' if abs(i)<=1 else 'adjoining'): arcade(k,i)
        with k.label('workshop'): workshop(k)
        if k.lod<2:
            with k.shade(.9),k.label('fittings'): fitout(k)


export(site,build,'Druid Street. gltf.scene.userData.anchors holds the cab-on-ramp, mechanic and camera positions and targets. The cab origin is the centre of its tyre contact rectangle.')
anchors(site,FACE,MARKS)
