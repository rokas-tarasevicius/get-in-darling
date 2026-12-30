"""Right-hand driving station, luggage bay and partitioned passenger compartment."""
from fittings import *

def cabin(g):
    box,tube = g.box,g.tube
    box('Carpet',(0,.338,.378),(1.727,.041,3.099),.02)
    # Fluted rubber mat, seat rails and the nearside luggage rack.
    box('Rubber',(0,.367,.824),(1.53,.02,1.222),.009)
    for i in range(-22,23):
        box('Trim',(i*.033,.38,.815),(.012,.005,1.173),.002,n=1,bevel=0)
    for s in (-1,1):
        box('Steel',(.411+.165*s,.391,-.269),(.044,.068,.621),.014)
        tube('Alloy',[(-.719,.363,-.345+s*.209),(-.717,.576,-.345+s*.209),
                      (-.68,.609,-.345+s*.209),(-.148,.609,-.345+s*.209),
                      (-.113,.574,-.345+s*.209),(-.113,.363,-.345+s*.209)],.014)
    box('Trim',(.411,.499,-.136),(.441,.204,.456),.043)
    # Shaped seat backs, bolsters, piping, stitched pads and adjustable headrests.
    def seat(x,z,w,driver):
        y=.646 if driver else .661
        box('Leather',(x,y,z),(w,.154,.529),.066,'x',6)
        box('Inset',(x,y+.053,z),(w-.109,.071,.447),.032,'x',4)
        g.loft('Leather',(x,y,z+.2),[(-.034,w,.15,.06,0,0),(.082,w,.188,.069,0,-.01),
              (.338,w,.149,.062,0,-.056),(.529,w-.025,.155,.073,0,-.095),
              (.584,w-.076,.126,.055,0,-.1)],'y')
        box('Inset',(x,y+.321,z+.163),(w-.123,.491,.111),.052,n=4)
        for i in range(5):
            box('Leather',(x,y+.166+i*.067,z+.106),(w-.166,.006,.005),.002,n=1,bevel=0)
        for s in (-1,1):
            xx=x+s*(w/2-.047)
            tube('Leather',[(xx,y+.092,z+.107),(xx,y+.251,z+.115),(xx,y+.48,z+.174),
                            (xx-s*.026,y+.51,z+.19)],.042,12)
            tube('Stitch',[(xx,y+.092,z+.062),(xx,y+.251,z+.07),(xx,y+.48,z+.129),
                           (xx-s*.026,y+.51,z+.148)],.0018,4)
            g.disc('Chrome',(x+.084*s,y+.607,z+.291),.011,.133,'y',10)
        box('Leather',(x,y+.723,z+.281),(.289,.196,.149),.061,n=6)
        box('Inset',(x,y+.719,z+.236),(.237,.139,.078),.038,n=4)
        box('Trim',(x-w*.5+.018,y+.084,z+.059),(.043,.074,.071),.014)
        box('Tail',(x-w*.5+.018,y+.119,z+.059),(.032,.012,.059),.005)
    seat(.411,-.131,.513,True)
    g.node('SeatDriver',(.411,.728,-.135))
    g.node('DriverEye',(.411,1.407,-.134))
    g.node()
    box('Trim',(0,.492,1.69),(1.619,.294,.586),.059)
    # Padded wheel tubs conceal both the tyres and the rear arch liners from inside.
    for s in (-1,1):
        box('Carpet',(s*.667,.539,1.574),(.038,.463,.999),.148,'x',6)
        box('Trim',(s*.776,.759,1.537),(.241,.059,.86),.043,'x')
        box('Leather',(s*.779,.787,1.519),(.164,.034,.527),.016,'x')
        box('Trim',(s*.816,.897,1.789),(.11,.272,.686),.043,'x')
    for i,side in enumerate(['L','C','R']):
        x=(i-1)*.513
        seat(x,1.679,.508,False)
        g.node('Seat'+side,(x,.747,1.656))
        g.node()
    for s in (-1,1):
        tube('Rubber',[(s*.739,1.485,2.008),(s*.736,1.23,1.823),(s*.752,.666,1.488)],.022,6)
        # Two rear-facing tip-ups, stowed upright. Rotate around X to deploy.
        x=s*.396
        box('Leather',(x,.943,.327),(.432,.561,.138),.058)
        g.node('TipUp'+('L' if s<0 else 'R'),(x,.716,.415))
        box('Inset',(x,.91,.438),(.429,.414,.094),.042)
        box('Trim',(x,.91,.476),(.401,.388,.066),.032)
        box('Grip',(x,1.041,.512),(.118,.033,.012),.009)
        g.node()
        for sign in (-1,1):
            g.disc('Steel',(x+sign*.202,.716,.416),.041,.047,'x',16)
        tube('Grip',[(s*.685,.641,.292),(s*.685,.682,.447),(s*.685,.726,.468),
            (s*.685,1.539,.468),(s*.685,1.593,.425),(s*.685,1.662,.292)],.018,12)
        tube('Grip',[(s*.756,1.688,.737),(s*.727,1.634,.759),(s*.727,1.634,1.014),
                      (s*.756,1.688,1.046)],.014)
        box('Trim',(s*.648,1.759,1.134),(.111,.045,.353),.021)
        box('Dial',(s*.648,1.737,1.134),(.071,.021,.302),.01)
    box('Trim',(0,.706,.239),(1.744,.751,.09),.035)
    box('Partition',(0,1.403,.237),(1.632,.667,.012),.036)
    for x in (-.799,-.238,.217,.799):
        box('Seal',(x,1.407,.242),(.026,.704,.038),.011)
    box('Seal',(0,1.746,.237),(1.631,.067,.079),.025)
    box('Alloy',(0,1.083,.259),(1.669,.029,.112),.014)
    box('Seal',(0,.977,.292),(.316,.141,.052),.024)
    box('Steel',(0,.94,.346),(.296,.029,.129),.014)
    box('Grip',(.143,.994,.313),(.026,.046,.025),.009)
    dashboard(g)

def dashboard(g):
    box,tube=g.box,g.tube
    box('Trim',(0,.697,-.997),(1.676,.51,.394),.088,'x',6)
    box('Leather',(0,.948,-.989),(1.747,.17,.541),.072,'x',6)
    box('Trim',(0,.733,-.767),(1.632,.28,.158),.046)
    box('Alloy',(0,.862,-.691),(1.596,.018,.017),.006)
    box('Seal',(-.438,.747,-.687),(.521,.132,.008),.017)
    box('Trim',(-.438,.746,-.681),(.509,.119,.009),.013)
    box('Chrome',(-.456,.779,-.67),(.116,.018,.023),.006)
    for x in (-.719,-.251,.701):
        box('Steel',(x,.944,-.708),(.168,.101,.044),.033)
        box('Seal',(x,.944,-.683),(.156,.088,.019),.027)
        for j in range(4):
            box('Trim',(x,.915+j*.019,-.668),(.142,.007,.014),.003,n=1)
        box('Alloy',(x,.951,-.659),(.049,.008,.013),.003,n=1)
    # Centre stack, tariff display and demister switches.
    box('Seal',(-.017,.787,-.686),(.356,.418,.139),.037)
    box('Display',(-.017,.85,-.613),(.301,.182,.016),.015)
    lettering(g,'LCD','TAXI',-.017,.873,-.603,.026,False,.49,.089)
    lettering(g,'Dial','LONDON',-.017,.821,-.603,.012,False,.56,.091)
    for i in range(6):
        box('Trim',(-.14+i*.049,.725,-.602),(.044,.027,.026),.004,n=1)
        box('Brake' if i==3 else 'Dial',(-.14+i*.049,.726,-.588),(.015,.004,.002))
    for x in (-.122,-.019,.084):
        g.disc('Alloy',(x,.661,-.601),.035,.042,'z',28)
        g.disc('Trim',(x,.661,-.578),.031,.021,'z',28)
        box('Dial',(x,.681,-.566),(.003,.012,.003))
    box('Trim',(-.029,1.08,-.906),(.298,.13,.128),.024)
    g.node('MeterScreen',(-.029,1.08,-.836))
    box('Display',(-.029,1.081,-.841),(.275,.104,.012),.011)
    lettering(g,'Hire','£ 0.00',.007,1.081,-.834,.048,False,.45,.103)
    lettering(g,'Dial','FARE',-.119,1.089,-.834,.014,False,.53,.1)
    g.node()
    # Instrument binnacle. Needle and wheel axes face the driver's chest.
    box('Trim',(.411,.982,-.81),(.441,.235,.293),.079)
    box('Display',(.411,.979,-.661),(.402,.184,.022),.057)
    for x in (.303,.519):
        g.ring('Alloy',(x,.979,-.647),.079,.003,'z',56)
        for i in range(25):
            a=pi*(.78-1.56*i/24)
            tube('Dial' if i<22 else 'Brake',[(x+cos(a)*r,.979+sin(a)*r,-.641)
                for r in (.071,.059 if i%3==0 else .065)],.0016,4)
        if x<.4:
            for i in range(5):
                a=pi*(1.22-1.44*i/4)
                lettering(g,'Dial',str(i*20),x+cos(a)*.046,.979+sin(a)*.046,-.638,.011,False,.46,.102)
            lettering(g,'LCD','MPH',x,.954,-.638,.008,False,.47,.093)
        else:
            lettering(g,'LCD','POWER',x,1.004,-.638,.009,False,.44,.098)
            lettering(g,'LCD','CHG',x,.946,-.638,.008,False,.46,.099)
        g.disc('Steel',(x,.979,-.631),.009,.012,'z',12)
        g.node('SpeedNeedle' if x<.4 else 'PowerNeedle',(x,.979,-.633))
        tube('Brake',[(x,.979,-.633),(x-.044,.941,-.633)],.0026,6)
        g.node()
    # Selector legend sits beside the needle. Gear cursor moves independently.
    for i,gear in enumerate('PRND'):
        lettering(g,'LCD',gear,.414,.999-.014*i,-.641,.009,False,.51,.101)
    g.node('GearCursor',(.403,.957,-.639))
    box('Grip',(.403,.957,-.639),(.004,.008,.002))
    g.node()
    centre = (.411,.942,-.548)
    tube('Seal',[(.411,.846,-.707),centre],.059,24)
    g.node('IndicatorStalk',(.363,.933,-.558))
    tube('Trim',[(.363,.933,-.558),(.267,.966,-.578),(.196,.977,-.572)],.013)
    g.disc('Seal',(.218,.977,-.573),.021,.064,'x',16)
    g.node('SteeringWheel',centre)
    def tilt(x,y,z):
        a=.431
        return (x,y*cos(a)+z*sin(a)+centre[1],z*cos(a)-y*sin(a)+centre[2])
    g.transform=tilt
    g.ring('Leather',(.411,0,0),.183,.019,'z',80,16)
    g.ring('Stitch',(.411,0,.008),.1655,.0013,'z',72,5)
    for s in (-1,1):
        tube('Trim',[(.411+s*.052,-.011,0),(.411+s*.144,-.008,0),(.411+s*.174,.007,0)],.029,12)
        tube('Chrome',[(.411+s*.054,-.041,.027),(.411+s*.131,-.033,.024),(.411+s*.17,-.024,.008)],.004)
        box('Seal',(.411+s*.109,-.002,.026),(.057,.051,.015),.012)
        for j in (-1,0,1):
            box('Dial',(.411+s*.108,j*.013,.034),(.016,.003,.002))
    tube('Trim',[(.411,-.05,0),(.411,-.181,0)],.026,12)
    box('Leather',(.411,-.006,.019),(.161,.138,.072),.049,n=6)
    g.transform=None
    g.node()
    # Mirror plane is a dedicated node so the cabin renderer can replace its material.
    tube('Seal',[(0,1.689,-.878),(0,1.62,-.745)],.016)
    box('Trim',(0,1.595,-.736),(.321,.109,.044),.029)
    g.node('RearViewMirror',(0,1.595,-.711))
    box('Mirror',(0,1.595,-.711),(.303,.092,.011),.018)
    g.node()
    for s in (-1,1):
        box('Lining',(s*.448,1.723,-.691),(.45,.038,.181),.018)
        box('Rubber',(.435+s*.083,.488,-.783),(.076,.103,.039),.013)
