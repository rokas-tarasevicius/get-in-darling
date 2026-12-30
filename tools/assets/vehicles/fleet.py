"""Traffic fleet. Each model has an opaque glass proxy for single-pass instancing."""
from functools import partial
from fittings import *
from cab import cab

def wheels(g,half,axles,r,w=.211,spokes=6):
    for i,z in enumerate(axles):
        for s,side in [(-1,'L'),(1,'R')]:
            wheel(g,s,half-w*.5,r,z,r,w,('F' if not i else 'R' if i==1 else str(i))+side,spokes)

def lamps(g,half,front,back,y=.628,large=False,thin=False):
    for s,side in [(-1,'L'),(1,'R')]:
        for rear,z in [(False,front),(True,back)]:
            d=1 if rear else -1
            w=half*(.31 if large else .405)
            x=s*(half-w/2-.086)
            h=.084 if thin else .157
            if large and rear:
                h=.18
            if g.lod<2:
                g.box('Seal',(x,y,z), (w+.03,h+.042,.058),.031,n=2)
            for name,material,dx,dy,width,height in ([
                ('Brake','Brake',0,h*.2,w,h*.48),('Tail','Tail',-.115*w,-h*.247,w*.735,h*.365),
                ('IndicatorR','Amber',.383*w,-h*.24,w*.205,h*.37)] if rear else [
                ('Head','Head',-.103*w,0,w*.76,h*.71),('IndicatorF','Amber',.39*w,0,w*.18,h*.72)]):
                pos=(x+s*dx,y+dy,z+.031*d)
                g.node(name+side,pos)
                g.box(material,pos,(width,height,.026),min(.022,height*.43),n=2)
            g.node()
            if not g.lod and not rear:
                for i in (-1,1):
                    g.disc('Chrome',(x+s*(-.105+.175*i)*w,y,z-.043),h*.32,.012,'z',24)
                    g.disc('Head',(x+s*(-.105+.175*i)*w,y,z-.052),h*.25,.009,'z',20)
    plate(g,front-.032,y-.197,True,'LX25 WDH')
    plate(g,back+.032,y-.197,False,'LX25 WDH')

def beacon(g,y,z,w):
    g.box('Seal',(0,y,z),(w,.054,.219),.02)
    for s,side in [(-1,'L'),(1,'R')]:
        p=(s*w*.256,y+.068,z)
        g.node('Siren'+side,p)
        g.box('Blue',p,(w*.47,.095,.199),.036)
        g.node()
    if g.lod<2:
        g.box('White',(0,y+.068,z),(.218,.097,.205),.036)

def checks(g,width,start,end,y,h,material,count=10,rows=2):
    step=(end-start)/count
    for s in (-1,1):
        for j in range(rows):
            for i in range(count):
                g.box(material if (j+i)%2 else 'HiVis',(s*width,y+j*h,start+(i+.5)*step),
                      (.012,h,step),axis='x')

def mirror(g,w,z,y):
    if g.lod==2:
        return
    for s in (-1,1):
        g.tube('Trim',[(s*(w-.059),y-.087,z),(s*(w+.119),y,z)],.026)
        g.box('Trim',(s*(w+.123),y,z),(.189,.115,.131),.043)
        g.box('Mirror',(s*(w+.123),y,z+.064),(.16,.091,.017),.029)

# Length, half width, height, beltline, tyre radius, axle distance to origin,
# front and rear roof corners, bottom of rear window and spoke count.
cars = {
    'hatch':(3.91,.861,1.462,.947,.306,1.251,-.441,1.149,1.817,5),
    'saloon':(4.717,.913,1.421,.944,.332,1.413,-.561,.921,1.917,8),
    'estate':(4.806,.928,1.503,.983,.34,1.451,-.562,1.723,2.215,7),
    'compact':(3.552,.812,1.532,.929,.287,1.171,-.473,1.013,1.625,4),
    'suv':(4.823,.971,1.732,1.097,.39,1.465,-.613,1.501,2.186,6),
    'police':(4.77,.941,1.512,.972,.341,1.452,-.598,1.681,2.19,7)
}

def car(g,kind):
    length,w,height,belt,r,a,top,tail,rear,spokes=cars[kind]
    l=length*.5
    police=kind=='police'
    suv=kind=='suv'
    paint='WhitePaint' if police else 'Paint'
    lower=.235 if suv else .167
    wheels(g,w,[-a,a],r,.231 if suv else .201,spokes)
    g.box('Rubber',(0,lower+.095,0),(w*1.49,.182,length-.141),.074)
    # Waist-high core, open arches with rolled eyebrows, front and rear bumper returns.
    g.box(paint,(0,(lower+belt)/2-.072,0),(w*1.461,belt-lower-.119,length-.161),.146)
    for s in (-1,1):
        n=[22,10,4][g.lod]
        rad=r+.047
        stations=[(-l+.103,lower+.046),(-l+.189,lower)]
        for z in (-a,a):
            stations.extend([(z-rad-.019,lower)]+[(z-rad*cos(i*pi/n),r+rad*sin(i*pi/n)) for i in range(n+1)]+[(z+rad+.019,lower)])
            if g.lod<2:
                g.tube('Trim' if suv else paint,[(s*(w+.001),r+rad*sin(i*pi/n),z-rad*cos(i*pi/n))
                        for i in range(n+1)],.026 if suv else .015,7 if not g.lod else 4)
        stations.extend([(l-.171,lower),(l-.072,lower+.042)])
        rows=[]
        for f,dx in [(0,-.029),(.11,0),(.68,.002),(.83,-.017),(1,-.041)] if not g.lod else [(0,0),(1,-.038)]:
            rows.append([(s*(w+dx-.133*max(0,(abs(z)-l+.425)/.425)**2),
                          y+(belt-.108*max(0,-z-.997)-.079*max(0,abs(z)-l+.349)/.349-y)*f,z) for z,y in stations])
        g.grid(paint,rows,flip=s>0)
        if g.lod<2:
            g.box('Trim',(s*(w-.022),lower+.039,0),(.089,.079,2*(a-rad)),.028,'x')
            for z in (-a+rad+.021,.112,a-rad-.019):
                g.tube('Seal',[(s*(w-.003),lower+.085,z),(s*(w+.005),lower+(belt-lower)*.68,z),
                               (s*(w-.013),lower+(belt-lower)*.83,z),(s*(w-.038),belt,z)],.004,4)
            for z in (-.047,a-rad-.144):
                g.box('Chrome',(s*(w-.016),belt-.115,z),(.034,.034,.154),.014,'x',2)
    for d in (-1,1):
        end=belt-(.119 if d<0 else .029)
        g.loft(paint,(0,0,d*(l-.228)),[(lower,w*1.723,.417,.157),
             (lower+.062,w*1.847,.481,.181),((end+lower)*.5,w*1.879,.468,.182),
             (end-.104,w*1.848,.442,.165),(end-.056,w*1.659,.326,.154)],'y')
        g.box('Trim',(0,lower+.068,d*(l-.083)),(w*1.792,.137,.198),.053)
    g.loft(paint,(0,0,0),[(-l+.029,w*1.482,.121,.058,0,belt-.219),
        (-l+.202,w*1.804,.157,.074,0,belt-.164),(-a,w*1.911,.169,.079,0,belt-.102),
        (-1.047,w*1.924,.151,.07,0,belt-.069),(l-.345,w*1.929,.163,.08,0,belt-.059),
        (l,w*1.653,.142,.064,0,belt-.121)],n=[5,2,0][g.lod])
    g.box('Seal',(0,.521 if not suv else .607,-l-.006),(w*.769,.201,.043),.061)
    if g.lod < 2:
        if kind in ('suv','saloon'):
            g.box('Trim',(0,(.717 if suv else .607)+.012,-l-.012),(.762,.106,.043),.032)
        for s in (-1,1):
            if kind in ('suv','saloon'):
                # Swept projector brows meeting a dark cross-car mask.
                y=.717 if suv else .607
                g.tube('Seal',[(s*.327,y,-l+.037),(s*w*.804,y,-l+.037),
                          (s*w*.891,y+.049,-l+.097),(s*w*.934,y+.098,-l+.263)],.063)
                g.tube('Head',[(s*w*.509,y+.046,-l-.057),(s*w*.813,y+.05,-l-.051),
                         (s*w*.918,y+.096,-l+.064),(s*w*.978,y+.144,-l+.239)],.011)

    if g.lod<2:
        for j in range(4):
            g.box('Steel',(0,.465+j*.034+(suv*.086),-l-.031),(w*.689,.011,.01))
        g.box('Trim',(0,lower+.169,-l-.017),(w*1.311,.092,.031),.033)
        for s in (-1,1):
            g.box('Seal',(s*w*.727,lower+.201,-l+.006),(.191,.103,.065),.041)
            g.box('Chrome',(s*w*.725,lower+.211,-l-.03),(.132,.014,.011),.005)
            g.tube('Tail',[(s*w*.811,.714 if suv else .602,l+.021),
                            (s*w*.909,.761 if suv else .649,l-.068),
                            (s*w*.961,.833 if suv else .72,l-.311)],.039)
        g.box('Trim',(0,belt-.178,l+.003),(w*1.187,.044,.045),.018)
    # A tapered greenhouse. Keep the glass smooth across the windscreen and backlight.
    front=-min(l-.52,a+.021)
    d=height-belt
    rings=[(.0,w*1.9,front,rear),(.155,w*1.88,front+.062,rear-.047),
           (.79,w*1.664,top-.19,tail+.191),(.936,w*1.536,top-.009,tail+.033)]
    g.loft('Tint',(0,belt,0),[(f*d,width,b-a,.127,0,-(a+b)*.5)
                                for f,width,a,b in rings],'y',n=[5,2,0][g.lod])
    g.loft(paint,(0,0,0),[(top-.11,w*1.378,.066,.031,0,height-.084),
       (top+.098,w*1.559,.103,.05,0,height-.05),(tail-.1,w*1.558,.096,.046,0,height-.056),
       (tail+.133,w*1.476,.112,.048,0,height-.091)],n=[5,2,0][g.lod])
    for s in (-1,1):
        for z0,z1,rad,m in [(front+.111,top+.044,.045,paint),(.096,.159,.048,'Seal'),
                             (rear-.121,tail-.047,.079,paint)]:
            g.tube(m,[(s*w*.937,belt,z0),(s*w*.935,belt+d*.155,z0+(z1-z0)*.107),
                      (s*w*.831,belt+d*.79,z0+(z1-z0)*.801),(s*w*.77,height-.059,z1)],rad,[10,5,4][g.lod])
        if g.lod<2:
            g.tube('Alloy',[(s*w*.951,belt+.012,front+.113),(s*w*.951,belt+.012,rear-.116)],.012,6)
            if kind in ('estate','suv','police'):
                g.tube('Alloy',[(s*w*.634,height-.056,top+.066),(s*w*.639,height+.038,top+.312),
                         (s*w*.639,height+.03,tail-.16),(s*w*.621,height-.051,tail+.057)],.026)
                g.tube('Seal',[(s*w*.95,belt,1.171),(s*w*.877,belt+d*.55,1.163),(s*w*.774,height-.069,1.149)],.038)
            g.tube(paint,[(s*w*.759,height-.079,top-.036),(s*w*.756,height-.047,top+.14),
                          (s*w*.749,height-.047,tail-.142),(s*w*.759,height-.082,tail+.106)],.038)
    if kind!='saloon':
        g.box(paint,(0,height-.075,tail+.159),(w*1.521,.061,.232),.029)
        g.box('Brake',(0,height-.083,tail+.273),(.571,.026,.021),.008)
    mirror(g,w,front+.324,belt+.071)
    lamps(g,w,-l,l,.717 if suv else .607,thin=kind=='saloon')
    if police:
        beacon(g,height+.057,-.107,1.16)
        checks(g,w+.01,-a+.167,a-.167,.608,.181,'Police',count=6)
        if g.lod==0:
            lettering(g,'Police','POLICE',0,.664,l+.058,.097)

def chevrons(g,z,w,y,n):
    for i in range(n):
        for s in (-1,1):
            base=y+.121*i
            pts=[(0,base,z),(s*w,base-.285,z),(s*w,base-.163,z),(0,base+.122,z)]
            g.face('HiVis' if i%2 else 'Red',pts if s>0 else pts[::-1])

def van(g,kind):
    small=kind=='van'
    ambulance=kind=='ambulance'
    l,w,h = (2.362,.945,1.941) if small else ((3.226,1.126,2.871) if ambulance else (3.399,1.11,3.192))
    a,b = -l+.971,l-(.862 if small else 1.442)
    r=.34 if small else .387
    m='HiVis' if ambulance else 'Paint'
    wheels(g,w, [a,b],r,.222)
    g.box('Trim',(0,.369,0),(w*1.474,.312,2*l-.158),.084)
    g.box(m,(0,.944,-l+.574),(1.821,.526,1.147),.128)
    g.box(m,(0,.581,-l+.286),(1.831,.461,.578),.124)
    g.box('Trim',(0,.398,-l+.101),(1.847,.314,.252),.119)
    g.box('Seal',(0,.706,-l-.002),(.904,.324,.081),.057)
    for i in range(4 if g.lod<2 else 1):
        g.box('Alloy',(0,.652+.061*i,-l-.046),(.862,.018,.013))
    ch=1.893 if small else 2.344
    z=-l+2.133
    g.loft('Tint',(0,0,0),[(1.11,1.821,z+l-.663,.079,0,-(z-l+.663)*.5),
        (ch-.136,1.73,z+l-1.102,.101,0,-(z-l+1.102)*.5)],'y')
    g.box(m,(0,ch-.095,z-.508),(1.861,.191,1.083),.086)
    g.box(m,(0,.78,z-.39),(1.72,.77,.834),.071)
    for s in (-1,1):
        g.tube(m,[(s*.871,1.131,-l+.709),(s*.819,ch-.093,-l+1.177)],.058)
        g.box(m,(s*.873,1.402,z-.059),(.114,ch-.867,.161),.049)
        g.box(m,(s*.892,.991,-l+1.457),(.102,.319,1.16),.031)
        g.box('Seal',(s*.941,1.033,z-.254),(.031,.052,.161),.019,'x')
        if g.lod<2:
            for axle in (a,b):
                g.tube('Trim',[(s*(w-.017),r+(r+.033)*sin(i*pi/16),axle+(r+.033)*cos(i*pi/16))
                               for i in range(17)],.032)
    mirror(g,.953,-l+1.263,1.309)
    bottom=.738 if small else .812
    g.box(m,(0,(bottom+h)*.5,(l+z)*.5),(2*w,h-bottom,l-z),.107,'x')
    g.box(m,(0,.552,(l+z)*.5),(w*1.55,.576,l-z),.056)
    if not small:
        g.loft(m,(0,0,0),[(z-1.234,w*1.604,.154,.064,0,ch+.074),
            (z-.712,w*1.788,h-ch-.11,.128,0,(ch+h)*.5),(z+.087,w*1.981,h-ch,.116,0,(ch+h)*.5)])
    for s in (-1,1):
        g.box(m,(s*(w-.055),.554,(b+z-r-.069)*.5),(.108,.486,b-z-r-.072),.035)
        g.box(m,(s*(w-.055),.554,(l+b+r+.073)*.5),(.108,.486,l-b-r-.073),.035)
        if g.lod<2:
            g.box('Steel',(s*(w-.009),.901,(l+z)*.5),(.027,.038,l-z-.091))
            g.box('Alloy',(s*w,h-.112,(l+z)*.5),(.03,.036,l-z-.059))
            g.box('Trim',(s*.091,1.131,l+.006),(.127,.039,.043),.012)
            if small or ambulance:
                g.box('Tint',(s*w*.424,h-.562,l+.004),(w*.796,.681,.026),.081)
            for j in range(3):
                g.box('Alloy',(s*(w-.073),.89+j*(h-.992)*.442,l+.007),(.082,.098,.051),.012)
    g.box('Trim',(0,(h+.813)*.5,l+.006),(.014,h-.922,.016))
    if ambulance:
        chevrons(g,l+.042,1.04,1.186,5)
        checks(g,w,z+.037,l-.041,1.101,.317,'Medic',8)
        beacon(g,h+.023,-l+1.392,1.526)
        if not g.lod:
            lettering(g,'Medic','AMBULANCE',0,1.809,l+.048,.124)
            lettering(g,'Medic','AMBULANCE',0,ch+.081,z-1.24,.112,True)
    lamps(g,w,-l-.026,l,.617,True)

fleet={name:partial(car,kind=name) for name in cars}
fleet.update({name:partial(van,kind=name) for name in ('van','luton','ambulance')})
fleet['taxi']=partial(cab,traffic=True)

def bus(g):
    w,l=1.249,5.42
    wheels(g,w,[-2.751,3.068],.485,.302,10)
    g.box('Trim',(0,.47,0),(1.829,.41,10.64),.175)
    for start,end in [(-l,-3.296),(-2.209,2.522),(3.612,l)]:
        g.box('Bus',(0,.731,(start+end)/2),(2*w,.922,end-start),.125,'y')
    # Mirror-dark glazing bands, red waist and rounded upper deck cap.
    for m,y,h,width,length,rounding in [
        ('Bus',1.114,.264,2.506,10.852,.206),('BusPane',1.861,1.359,2.502,10.866,.224),
        ('Bus',2.641,.338,2.511,10.848,.186),('BusPane',3.403,1.312,2.497,10.819,.239),
        ('Bus',4.139,.251,2.475,10.754,.246),('Bus',4.264,.128,2.347,10.602,.238)]:
        g.box(m,(0,y,0),(width,h,length),rounding,'y',bevel=min(h*.235,.051))
    for s in (-1,1):
        for z in (-2.751,3.068):
            if g.lod<2:
                g.tube('Bus',[(s*1.237,.485+.537*sin(i*pi/16),z+.531*cos(i*pi/16))
                    for i in range(17)],.058)
        for z in (-5.268,5.268):
            g.box('Bus',(s*1.129,2.563,z),(.225,3.2,.256),.092,'y')
        if g.lod<2:
            # Shadows of seats behind the smoked side glass and warm deck strips.
            for deck in (1.859,3.402):
                for j in range(9):
                    z=-4.635+j*1.147
                    if deck<2 and ((s<0 and (j==0 or j==1 or j==4)) or (s>0 and j==8)):
                        continue
                    g.box('BusStrip',(s*1.253,deck+.514,z),(.009,.026,1.035))
                    if not g.lod:
                        g.box('BusRail',(s*1.254,deck-.073,z+.337),(.012,.976,.019))
                        for sign in (-1,1):
                            g.box('Tint',(s*1.254,deck-.458,z+sign*.254),(.009,.359,.317),.081,'x',2,bevel=0)
        for j in range(1,9):
            z=-5.205+j*1.147
            if g.lod<2:
                for y in (1.859,3.402):
                    g.box('Seal',(s*1.25,y,z),(.018,1.269,.058))
                    if not g.lod:
                        g.box('Steel',(s*1.253,y+.323,z-.548),(.016,.024,1.073))
                        g.box('Seal',(s*1.252,y+.411,z-.248),(.02,.176,.016))
            else:
                g.box('Seal',(s*1.253,2.661,z),(.014,2.721,.049))
        if g.lod<2:
            g.box('Trim',(s*1.251,.52,.211),(.02,.102,4.479))
            g.box('Seal',(s*1.255,2.51,0),(.022,.042,10.299))
            for j in range(7):
                g.box('Amber',(s*1.26,.693,-4.851+j*1.583),(.02,.048,.117),.012,n=1)
    # Two sets of kerbside folding doors with an amber safety strip.
    for z in (-4.207,.527):
        g.box('Seal',(-1.253,1.387,z),(.045,2.246,1.427),.045,'x')
        for i in (-1,1):
            g.box('Tint',(-1.28,1.456,z+i*.339),(.036,1.993,.587),.068,'x')
            if g.lod<2:
                g.box('Grip',(-1.304,1.207,z+i*.087),(.018,1.617,.029))
                g.box('Steel',(-1.304,.509,z+i*.339),(.018,.129,.581))
    g.box('Bus',(1.243,1.859,4.509),(.041,1.473,1.409),.091,'x')
    g.box('Bus',(0,1.848,l-.027),(2.304,1.726,.119),.101)
    if g.lod<2:
        for j in range(12):
            g.box('Trim',(0,1.129+j*.068,l+.042),(1.971,.029,.023),.011,n=1)
        g.box('Seal',(0,1.817,-l-.012),(.042,1.307,.047))
        for s in (-1,1):
            g.tube('Seal',[(s*.816,1.141,-l-.051),(s*.209,1.571,-l-.055)],.016)
            g.tube('Seal',[(s*1.154,2.427,-l+.18),(s*1.441,2.354,-l-.235),
                            (s*1.441,2.111,-l-.231)],.03)
            g.box('Trim',(s*1.435,2.073,-l-.238),(.192,.354,.129),.045)
    if g.lod<2:
        g.box('Trim',(0,.424,-l-.023),(2.204,.112,.084),.041)
        g.box('Seal',(0,.961,-l-.026),(1.237,.074,.023),.021)
        for s in (-1,1):
            g.box('Brake',(s*1.048,3.912,l-.005),(.151,.135,.079),.041)
            g.box('Trim',(s*1.262,1.128,3.964),(.03,.056,1.142))
        for s in (-1,1):
            for sign in (-1,1):
                z=s*5.413
                g.box('BusStrip',(sign*.593,3.892,z),(.675,.026,.014))
                g.box('BusRail',(sign*.749,3.378,z),(.027,1.092,.013))
                g.box('Tint',(sign*.617,2.966,z),(.729,.314,.016),.053,n=2,bevel=0)
    g.box('Display',(0,2.523,-l-.062),(2.203,.488,.091),.043)
    g.box('Display',(0,2.317,l+.042),(1.042,.462,.083),.039)
    if g.lod<2:
        g.node('RouteFront',(0,2.524,-l-.112))
        lettering(g,'Dial','15  TOWER HILL',0,2.524,-l-.112,.196,True,.49,.097)
        g.node('RouteRear',(0,2.321,l+.088))
        lettering(g,'Dial','15',0,2.321,l+.088,.29,False,.582,.119)
        g.node()
    lamps(g,w,-l-.018,l+.039,.771,True)

def truck(g,kind):
    fire=kind=='fire'
    refuse=kind=='bin-lorry'
    l=4.217 if fire else (4.569 if refuse else 4.732)
    w=1.219
    m='Red' if fire else ('WhitePaint' if refuse else 'Paint')
    axles=[-l+1.426,l-2.672,l-1.381] if refuse else [-l+1.426,l-1.818]
    wheels(g,w,axles,.504,.324,10)
    g.box('Steel',(0,.629,0),(1.777,.629,2*l-.146),.11)
    g.box('Trim',(0,.581,-l+.199),(2.409,.612,.45),.117)
    g.box('Trim',(0,.569,l-.143),(2.362,.401,.292),.07)
    back=-l+(3.491 if fire else 2.479)
    cab_length=l+back
    for material,y,h,width,depth in [(m,1.242,.663,2.433,cab_length),
        ('Tint',2.038,1.052,2.411,cab_length-.064),(m,2.678,.303,2.421,cab_length-.089)]:
        g.box(material,(0,y,-l+cab_length/2),(width,h,depth),.161,'y')
    g.box('Trim',(0,1.147,-l-.014),(1.798,.602,.082),.109)
    if g.lod<2:
        for j in range(5):
            g.box('Alloy',(0,.944+j*.101,-l-.06),(1.649,.024,.018))
        for s in (-1,1):
            g.tube('Seal',[(s*1.091,2.53,-l+.289),(s*1.453,2.356,-l+.123),
                            (s*1.453,1.832,-l+.16),(s*1.123,1.682,-l+.27)],.026)
            g.box('Trim',(s*1.459,2.162,-l+.118),(.174,.443,.171),.042)
            for z in axles:
                g.tube('Trim',[(s*1.203,.504+.567*sin(i*pi/16),z+.567*cos(i*pi/16))
                    for i in range(17)],.056)
    for s in (-1,1):
        for z in [-l+.16,back-.299]+([back-1.603] if fire else []):
            g.box(m,(s*1.137,2.067,z),(.15,1.106,.178),.064)
        g.box('Steel',(s*1.019,.666,back+.881),(.342,.421,1.754),.086)
        g.box(m,(s*1.211,1.3,-l+1.841),(.032,.062,.186),.019)
    length=l-back-.075
    centre=l-length*.5
    if fire:
        g.box(m,(0,1.877,centre),(2.442,1.701,length),.131)
        for s in (-1,1):
            for j in range(3):
                z=back+.87+j*1.601
                g.box('Alloy',(s*1.227,1.911,z),(.063,1.294,1.404),.037,'x')
                if g.lod<2:
                    for k in range(11):
                        g.box('Steel',(s*1.263,1.363+.109*k,z),(.013,.012,1.392))
                    g.box('Seal',(s*1.27,1.332,z),(.028,.059,.371))
            g.box('HiVis',(s*1.235,1.162,centre),(.063,.138,length))
            for i in range(2):
                g.box('Alloy',(s*.393,2.891+.139*i,.19),(.091,.109,7.821),.029)
        for i in range(24 if g.lod<2 else 8):
            g.box('Steel',(0,2.904,-3.512+i*(.313 if g.lod<2 else .951)),(.79,.047,.047))
        g.box('Alloy',(0,1.943,l+.018),(1.972,1.415,.077),.031)
        chevrons(g,l+.059,.966,1.551,9)
        beacon(g,2.876,-l+.396,1.711)
        if not g.lod:
            lettering(g,'White','FIRE',0,1.425,-l-.078,.184,True)
    elif refuse:
        g.box('Medic',(0,2.082,centre-.459),(2.451,2.052,length-.928),.36,'x')
        chevrons(g,l-.912,1.077,2.089,6)
        for s in (-1,1):
            g.box('WhitePaint',(s*1.23,2.25,centre-.478),(.041,.613,length-1.217),.041,'x')
            for z in (back+.319,l-1.287):
                g.box('WhitePaint',(s*1.243,2.092,z),(.051,1.978,.151),.028,'x')
            g.tube('Steel',[(s*1.126,2.953,l-1.112),(s*1.127,1.137,l-.166)],.113)
            g.tube('Grip',[(s*1.199,1.719,l-.67),(s*1.192,1.837,l-.309),(s*1.188,.723,l-.317)],.026)
            g.box('Steel',(s*.749,.618,l-.05),(.587,.108,.351))
        g.box('Trim',(0,1.299,l-.578),(2.123,.889,.818),.161)
        g.box('Amber',(0,1.027,l-.167),(1.788,.277,.291),.054)
    else:
        g.box('WhitePaint',(0,2.302,centre),(2.463,2.423,length),.092)
        g.loft(m,(0,0,0),[(-l+.359,1.867,.138,.051,0,2.823),(back-.129,2.306,.691,.145,0,3.081)])
        for s in (-1,1):
            for y in (1.177,3.443):
                g.box('Alloy',(s*1.238,y,centre),(.049,.107,length))
            g.box('Steel',(s*.697,2.29,l+.013),(.049,2.286,.055))
            if g.lod<2:
                for i in range(9):
                    g.box('Alloy',(s*1.237,2.305,back+.277+i*.792),(.013,2.211,.023))
    lamps(g,w,-l-.039,l+.02,.663,True)

fleet['bus']=bus
fleet.update({name:partial(truck,kind=name) for name in ('lorry','fire','bin-lorry')})

def bike(g,kind):
    motor=kind=='moped'
    hire=kind=='ebike'
    r=.262 if motor else .342
    a=.671 if motor else .532
    t=.044 if motor else (.023 if hire else .018)
    m='Red' if hire else 'Paint'
    tube,box=g.tube,g.box
    for s,name in [(-1,'FL'),(1,'RL')]:
        p=(0,r,s*a)
        g.node('Wheel'+name,p)
        n=[40,20,9][g.lod]
        g.ring('Rubber',p,r-t,t,'x',n,[10,6,4][g.lod])
        g.ring('Alloy',p,r-2*t,.013,'x',n,4)
        g.disc('Steel',p,.069 if motor else .032,.15,'x',n)
        if g.lod<2:
            for i in range(7 if motor else 18):
                theta=i*2*pi/(7 if motor else 18)
                tube('Alloy',[(.019*(-1)**i,r,s*a),(0,r+(r-2*t)*sin(theta),s*a+(r-2*t)*cos(theta))],
                     .017 if motor else .003,5)
            g.disc('Steel',(-.034,r,s*a),.104 if motor else .076,.01,'x',n)
        g.node()
        for sign in (-1,1):
            tube('Steel',[(sign*.071,r,s*a),(sign*.069,.454,s*a+.021),
                (sign*.028,.796,-.377 if s<0 else .133)],.024 if motor else .014)
        if g.lod<2:
            tube(m,[(0,r+(r+.031)*sin(i*pi/20),s*a+(r+.031)*cos(i*pi/20))
                 for i in (range(4,17) if s<0 else range(1,16))],t*.92)
    if motor:
        box(m,(0,.349,.081),(.409,.107,.993),.05)
        box(m,(0,.612,.381),(.402,.274,.814),.132,'x')
        box('Leather',(0,.758,.332),(.382,.117,.696),.057,'x')
        g.loft(m,(0,0,0),[(.321,.322,.201,.078,0,.316),(.647,.409,.286,.121,0,.427),
            (.913,.383,.229,.112,0,.478)],'y')
        box('WhitePaint',(0,.978,.711),(.578,.519,.532),.052)
        box('Trim',(0,1.217,.711),(.595,.069,.552),.029)
        box('Grip',(0,1.072,.711),(.589,.088,.539),.014)
        box('Yellow',(0,.509,.831),(.238,.164,.027),.011)
        for s in (-1,1):
            tube('Chrome',[(s*.183,1.042,-.414),(s*.351,1.182,-.506)],.011)
            box('Seal',(s*.353,1.187,-.503),(.133,.089,.057),.029)
    else:
        bb=(0,.316,.076)
        tube(m,[(0,.851,.131),bb,(0,.711,-.394),(0,.861,-.344)],.028 if hire else .021)
        tube(m,[(0,.608 if hire else .786,.118),(0,.691 if hire else .822,-.366)],.024)
        tube('Steel',[(0,.803,.124),(0,.936,.161)],.018)
        for s in (-1,1):
            tube(m,[bb,(s*.069,r,a)],.015)
            tube('Steel',[(s*.026,.316,.076),(s*.112,.316+.133*s,.076)],.012)
            box('Rubber',(s*.144,.316+.133*s,.076),(.119,.034,.074),.012)
        if g.lod<2:
            g.ring('Steel',(.052,.316,.076),.077,.009,'x',24,5)
            for h in (-1,1):
                tube('Steel',[(.064,.316+h*.071,.076),(.064,r+h*.034,a)],.006,4)
        if hire:
            box('Trim',(0,.765,.503),(.182,.174,.446),.058,'x')
            box('Red',(0,.771,.511),(.19,.134,.412),.047,'x')
            box('Trim',(0,.828,-.597),(.304,.218,.32),.049,'y')
            box('Red',(0,.833,-.608),(.311,.066,.327),.021)
            tube('Trim',[(0,.42,-.046),(0,.671,-.309)],.061)
        box('Leather',(0,.949,.139),(.184,.061,.258),.029,'y')
    tube('Steel',[(0,.841,-.383),(0,1.016,-.352)],.023)
    tube('Steel',[(-.332,1.079,-.287),(-.188,1.08,-.363),(-.097,1.015,-.384),
        (.097,1.015,-.384),(.188,1.08,-.363),(.332,1.079,-.287)],.016)
    for s in (-1,1):
        g.disc('Rubber',(s*.28,1.08,-.307),.024,.124,'x',12)
    pos=(0,.821,-.591 if motor else -.789 if hire else -.448)
    g.node('HeadL',pos)
    g.disc('Head',pos,.096 if motor else .041,.082,'z',16)
    pos=(0,.635 if motor else .748 if hire else .871,.806 if motor else .747 if hire else .175)
    g.node('BrakeL',pos)
    box('Brake',pos,(.214 if motor else .071,.054,.049),.02)
    if motor:
        for s,side in [(-1,'L'),(1,'R')]:
            for end,z in [('F',-.573),('R',.794)]:
                p=(s*.152,.693,z)
                g.node('Indicator'+end+side,p)
                box('Amber',p,(.069,.044,.046),.016)
    g.node('Rider',(0,.81 if motor else .978,.162 if motor else .132))
    g.node()

fleet.update({name:partial(bike,kind=name) for name in ('cycle','ebike','moped')})
