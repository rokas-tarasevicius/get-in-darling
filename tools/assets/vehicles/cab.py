"""Electric London cab. Wheel centres 2.99 m apart, seat anchors at the cushions."""
from fittings import *

def cab(g,traffic=False):
    exterior(g,traffic)
    if not traffic and g.lod==0:
        from cabin import cabin
        cabin(g)

def exterior(g,traffic):
    lod = g.lod
    near = not lod
    detail = near and not traffic
    box,tube = g.box,g.tube
    glass = 'Tint' if lod or traffic else 'Glass'
    # Floor and undertray leave room in the arches at full lock.
    box('Rubber',(0,.233,0),(1.38,.155,4.54),.069,n=1)
    box('Carpet',(0,.326,0),(1.79,.07,2.10),.026,n=1)
    box('Paint',(0,.553,-1.742),(1.412,.566,1.017),.135)
    box('Paint',(0,.392,1.74),(1.398,.372,1.053),.16)
    box('Paint',(0,.648,2.224),(1.774,.792,.349),.154,'y')
    # Bonnet and roof: crowned transverse sections.
    g.loft('Paint',(0,0,0),[
        (-2.348,1.02,.134,.06,0,.808),(-2.317,1.25,.208,.09,0,.833),
        (-2.19,1.555,.248,.118,0,.857),(-1.89,1.69,.278,.13,0,.875),
        (-1.37,1.786,.279,.138,0,.903),(-1.14,1.813,.244,.115,0,.929),
    ],n=[6,2,0][lod])
    g.loft('Paint',(0,0,0),[
        (-.908,1.42,.063,.028,0,1.761),(-.829,1.585,.115,.055,0,1.78),
        (-.648,1.698,.141,.069,0,1.802),(-.224,1.727,.149,.071,0,1.823),
        (1.246,1.74,.151,.072,0,1.837),(1.885,1.693,.142,.068,0,1.807),
        (2.122,1.589,.122,.059,0,1.766),(2.2,1.474,.114,.051,0,1.709)
    ],n=[6,2,0][lod])
    taxi_light(g,1.869,-.589)
    if detail:
        box('Lining',(0,1.781,.648),(1.568,.045,2.831),.019)
        for s in (-1,1):
            tube('Seal',[(s*.639,1.865,-.546),(s*.675,1.895,.067),
                         (s*.674,1.899,1.296),(s*.609,1.858,1.932)],.009)
    for s,side in [(-1,'L'),(1,'R')]:
        for end,z in [('F',-1.49),('R',1.5)]:
            wheel(g,s,.803,.351,z,.351,.226,end+side,9)
            if lod<2:
                n=28 if near else 12
                lip = [(s*.938,.35+.394*sin(i*pi/n),z+.397*cos(i*pi/n)) for i in range(n+1)]
                tube('Trim',lip,.019,8 if near else 4)
                g.grid('Rubber',[lip,[(s*.65,y,zz) for x,y,zz in lip]],flip=s>0)
        # Inner and outer jambs; end panels taper toward the crown.
        def panel(start,end,axle=None):
            stations = [start,end]
            if axle is not None:
                n=[28,12,4][lod]
                stations += [axle-.397*cos(i*pi/n) for i in range(n+1) if start<axle-.397*cos(i*pi/n)<end]
            stations = sorted(stations)
            rows=[]
            for f,x in [(0,.912),(.025,.935),(.08,.944),(.67,.937),(.92,.922),(1,.904)] if near else [(0,.92),(.7,.939),(1,.904)]:
                row=[]
                for z in stations:
                    v = (z-axle)/.397 if axle is not None else 2.
                    low = .35+.394*sqrt(max(0,1-v*v)) if abs(v)<=1.0001 else .264
                    top = 1.048-max(-z-1.18,0)*.116-max(z-2,0)*.044
                    xx = x-max(-z-1.93,0)**2*.58-max(z-2,0)**2*.74
                    y=low+f*(top-low)
                    if near and f<=.08:
                        xx = max(xx,.943) if low>.39 else xx
                    if near and .08<f<1:
                        y=max(low+.045,.264+f*(top-.264))
                    row.append((s*xx,y,z))
                rows.append(row)
            g.grid('Paint',rows,flip=s>0)
            if detail:
                g.grid('Trim',[[ (s*.859,y,z) for _,y,z in row] for row in rows],flip=s<0)
                for i in (0,-1):
                    g.grid('Seal',[[row[i] for row in rows],[(s*.855,row[i][1],row[i][2]) for row in rows]],flip=(i==0)==(s<0))
        panel(-2.296,-1.078,-1.49)
        panel(1.353,2.29,1.5)
        if lod<2:
            # Rolled wing tops and D-post returns blend into the roof rail.
            g.grid('Paint', [[(s*x,y,z) for x,y,z in row] for row in (
                [(.825,.919,-2.296),(.904,.956,-1.978),(.904,1.012,-1.49),(.904,1.048,-1.078)],
                [(.794,.939,-2.296),(.871,.982,-1.978),(.877,1.029,-1.49),(.881,1.053,-1.078)],
                [(.562,.903,-2.296),(.618,.983,-1.978),(.69,1.038,-1.49),(.714,1.036,-1.078)]
            )],flip=s>0)
            tube('Paint',[(s*.802,1.756,-.829),(s*.827,1.793,-.467),
                 (s*.836,1.797,1.252),(s*.822,1.77,1.813),(s*.769,1.714,2.1)],.049)
            box('Paint',(s*.818,.648,-2.254),(.137,.522,.163),.064,'x')
            box('Paint',(s*.781,1.325,2.211),(.18,.73,.164),.078,'y')

        box('Trim',(s*.875,.247,0),(.112,.1,2.153),.032,'x')
        if near:
            tube('Alloy',[(s*.931,.26,-1.045),(s*.931,.26,1.035)],.011)
            tube('Seal',[(s*.581,.926,-2.254),(s*.647,.981,-2.037),
                         (s*.686,1.016,-1.719),(s*.737,1.044,-1.195)],.004,5)
        def sx(y):
            return .907-.105*(y-1.043)
        def glasspanel(outline):
            points=[(s*sx(y),y,z) for z,y in outline]
            g.face(glass, points[::-1] if s>0 else points)
            if lod<2:
                tube('Seal',points,.023,6 if near else 4,True)
        # Painted A/B/C/D posts and rear quarter glass stay with the body.
        for a,b,r in [((.9,1.024,-1.207),(.794,1.761,-.849),.065),
                      ((.902,1.035,-.096),(.85,1.797,-.082),.058),
                      ((.896,1.04,1.349),(.844,1.774,1.33),.065),
                      ((.808,.983,2.259),(.756,1.729,2.105),.107)]:
            tube('Paint',[(s*x,y,z) for x,y,z in (a,b)],r,[12,6,4][lod])
        glasspanel([(1.381,1.045),(2.156,1.045),(2.069,1.689),(1.904,1.735),(1.389,1.763)])
        if near:
            tube('Chrome',[(s*.908,1.035,1.353),(s*.902,1.035,2.164)],.012)

        for front in (True,False):
            a,b = (-1.071,-.102) if front else (-.09,1.345)
            g.node('Door'+('F' if front else 'R')+side,(s*.922,.839,a if front else b))
            panel(a,b,None if front else 1.5)
            outline=([(a-.055,1.047),(b-.047,1.047),(b-.047,1.762),(-.741,1.731),(-.825,1.695)]
                     if front else [(a+.05,1.047),(b-.045,1.047),(b-.045,1.758),(a+.05,1.762)])
            glasspanel(outline)
            if lod<2:
                tube('Chrome',[(s*.913,1.038,a),(s*.913,1.038,b)],.011,6)
                tube('Trim',[(s*.942,.471,a),(s*.942,.471,min(b,1.102))],.016,6)
                h = b-.144 if front else a+.146
                box('Seal',(s*.936,.914,h),(.018,.076,.22),.031,'x',2)
                box('Chrome',(s*.953,.919,h),(.041,.036,.197),.018,'x',2)
                if front:
                    tube('Seal',[(s*.928,1.063,-.978),(s*1.065,1.13,-.96)],.036)
                    box('Paint',(s*1.093,1.178,-.978),(.226,.144,.143),.052)
                    box('Seal',(s*1.093,1.177,-.912),(.223,.138,.025),.049)
                    box('Mirror',(s*1.093,1.178,-.899),(.204,.121,.013),.042)
                if detail:
                    glass_top = [(s*(sx(y)-.005),y,z) for z,y in outline]
                    tube('Trim',glass_top,.028,8,True)
                    box('Leather',(s*.833,.804,(a+b)*.5),(.076,.459,b-a-.04),.048,'x')
                    box('Inset',(s*.783,.865,(a+b)*.5),(.022,.199,b-a-.167),.047,'x')
                    box('Trim',(s*.762,.747,(a+b)*.5),(.111,.07,.49),.031,'x')
                    box('Chrome',(s*.766,.915,a+.212),(.019,.034,.129),.014,'x')
                    for j in range(4):
                        box('Seal',(s*.742,.782,a+.33+j*.032),(.042,.01,.023),.004,n=1)
                    if not front:
                        tube('Grip',[(s*.79,.896,.782),(s*.736,.861,.768),(s*.736,.734,.684),
                                     (s*.76,.711,.646)],.017)
            g.node()
    # Bowed windscreens, with seals following the exact perimeter.
    for front in (True,False):
        rows=[]
        for t in (0,.45,1):
            row=[]
            for i in range(-[10,4,1][lod],[10,4,1][lod]+1):
                u=i/[10,4,1][lod]
                if front:
                    row.append((u*(.875-.096*t),1.022+.726*t,-1.195+.367*t-.093*(1-u*u)))
                else:
                    row.append((u*(.778-.053*t),1.012+.68*t,2.309-.14*t+.061*(1-u*u)))
            rows.append(row)
        g.grid(glass,rows,flip=front)
        if lod<2:
            tube('Seal',rows[0]+rows[-1][::-1],.026,7,True)
    if detail:
        for s,side in [(-1,'L'),(1,'R')]:
            pivot = (s*.412+.227,1.065,-1.274+.116*(s*.412+.227)**2)
            g.node('Wiper'+side,pivot)
            tube('Trim',[pivot,(pivot[0]-.243,1.098,-1.279+.026*s)],.009)
            x=pivot[0]-.24
            tube('Seal',[(u,1.102,-1.279+.113*u*u) for u in (x-.318,x-.18,x,x+.18,x+.318)],.012)
        g.node()
    # Radiator, slatted lower intake, projector lamps and split chrome bumper.
    box('Paint',(0,.563,-2.23),(1.775,.669,.28),.176,'z',5)
    box('Trim',(0,.311,-2.305),(1.813,.218,.22),.092,'z',4)
    box('Black',(0,.322,-2.407),(1.189,.146,.037),.056,'z',3)
    box('Chrome',(0,.673,-2.356),(.891,.56,.118),.099,'z',6)
    box('Black',(0,.673,-2.395),(.832,.507,.062),.073,'z',5)
    if lod<2:
        for i in range(-11,12,1 if near else 2):
            box('Chrome',(i*.0344,.68,-2.428),(.012,.463-.045*(abs(i)/11)**8,.016),.005,n=1,bevel=0)
        if near:
            for j in range(6):
                box('Steel',(0,.51+j*.064,-2.426),(.79,.007,.009))
        for s in (-1,1):
            box('Chrome',(s*.694,.404,-2.398),(.426,.041,.048),.019)
            box('Seal',(s*.707,.309,-2.392),(.312,.116,.058),.046)
            box('Head',(s*.705,.316,-2.422),(.181,.019,.014),.008,n=1)
    plate(g,-2.439,.435,True)
    box('Paint',(0,.713,2.366),(1.583,.699,.099),.107)
    box('Trim',(0,.311,2.334),(1.815,.185,.205),.082)
    box('Seal',(0,.727,2.418),(.672,.187,.014),.031)
    plate(g,2.435,.718)
    if near:
        box('Chrome',(0,.853,2.432),(.721,.029,.027),.013)
        box('Alloy',(0,.358,2.428),(1.553,.036,.02),.013)
        for j in range(9):
            tube('Steel',[(-.705,1.112+j*.057,2.303-j*.0117),(0,1.112+j*.057,2.354-j*.0117),
                           (.705,1.112+j*.057,2.303-j*.0117)],.0013,3)
        tube('Seal',[(-.512,1.077,2.364),(.107,1.077,2.396),(.218,1.041,2.388)],.013)
    for s,side in [(-1,'L'),(1,'R')]:
        x=s*.66
        if lod<2:
            for m,r,z in [('Seal',.176,-2.339),('Chrome',.158,-2.362),('Steel',.143,-2.384)]:
                g.disc(m,(x,.723,z),r,.053,'z',[40,14][lod])
        g.node('Head'+side,(x,.723,-2.411))
        if near:
            g.ring('Head',(x,.723,-2.412),.119,.012,'z',48,8)
            g.disc('Tint',(x,.723,-2.409),.103,.013,'z',36)
            g.ring('Chrome',(x,.726,-2.422),.064,.008,'z',32,6)
            g.lathe('Head',(x,.726,-2.417),[(-.026,.016),(-.02,.042),(-.008,.058),(.003,.06)],'z',32)
        else:
            g.disc('Head',(x,.723,-2.416),.118,.026,'z',12 if lod==1 else 6)
        g.node('IndicatorF'+side,(x,.512,-2.367))
        box('Amber',(x,.512,-2.367),(.199,.034,.04),.016,n=2)
        g.node()
        x=s*.786
        if lod<2:
            box('Seal',(x,.768,2.338),(.205,.637,.181),.085)
            box('Chrome',(x,.768,2.405),(.183,.604,.062),.078)
        for name,m,y,h in [('Tail','Tail',.609,.201),('Brake','Brake',.929,.241),
                           ('IndicatorR','Amber',.768,.081),('Reverse','Reverse',.471,.063)]:
            g.node(name+side,(x,y,2.442))
            box(m,(x,y,2.442),(.154,h,.045),min(.046,h*.32),n=3)
            if near and h>.1:
                for i in range(4):
                    box(m,(x,y-h*.29+i*h*.176,2.467),(.119,.009,.008),.004,n=1)
        g.node()
    g.node('BrakeHigh',(0,1.72,2.24))
    box('Brake',(0,1.72,2.24),(.52,.032,.03),.014,n=2)
    g.node()
