"""A two-door London double decker. The waist, windows and roof share the same rounded corners."""
from math import cos, sin, pi
import numpy as np
from fittings import plate, wheel
from geometry import rect
from occupants import person
from signs import write

def bus(g):
    level = g.lod
    close, interior = level == 0, level < 2
    glass = 'BusGlass' if interior else 'BusPane'
    n = [8, 3, 1][level]
    red = 'BusRed'
    def box(m, p, size, r=0., axis='z'):
        g.box(m, p, size, r if close else 0., axis, n=2, bevel=0)
    def band(m, sections, caps=False, returns=False):
        rows = []
        for y, w, nose, end, r in sections:
            rows.append([(x,y,(end-nose)/2-z) for x,z in rect(2*w,end+nose,r,n)])
        if returns:
            # The skirts between these two returns are cut round the wheels.
            for edge in range(len(rows[0])):
                pair = [[row[edge-1],row[edge]] for row in rows]
                if abs(sum(p[2] for p in pair[0])) > 10.1: g.grid(m,pair)
        else: g.grid(m,rows,True,caps)
    def pane(m,y,z,h,w,x):
        box(m,(x,y,z),(.021,h,w),.035,'x')
    # Chassis, wheel wells, kerbside doors, bumper with a dropped centre to the screen.
    box('Plastic',(0,.56,0),(1.88,.46,10.54))
    for axle,z in [('F',-2.75),('R',3.068)]:
        for side,letter in [(-1,'L'),(1,'R')]:
            wheel(g,side,1.057,.495,z,.495,.31,axle+letter,10)
            if close:
                g.node('Wheel'+axle+letter)
                g.disc('Steel',(side*1.219,.495,z),.229,.018,'x',24)
                for j in range(10):
                    a=j*pi/5
                    g.disc('Chrome',(side*1.233,.495+.139*cos(a),z+.139*sin(a)),.018,.026,'x',6)
                g.node()
    for s in [-1,1]:
        for a,b in [(-5.16,-3.32),(-2.18,2.498),(3.638,5.13)]:
            if s<0 and b<0: continue
            for start,end in ([(-2.18,-.24),(1.13,2.498)] if s<0 and a<0<b else [(a,b)]):
                pane(red,.702,(start+end)/2,.874,end-start,s*1.241)
                if interior: pane('Seal',.297,(start+end)/2,.036,end-start,s*1.254)
        for z in (-2.75,3.068):
            t=np.linspace(0,pi,[25,11,6][level])
            lip=[(s*1.249,.48+.57*sin(k),z+.57*cos(k)) for k in t]
            g.grid(red,[lip,[(x,1.139,u) for x,y,u in lip]],flip=s<0)
            g.grid('Plastic',[lip,[(s*.81,y,u) for x,y,u in lip]],flip=s<0)
            if interior: g.tube('Trim',lip,.025,5)
        for z in (5.065,-5.075):
            box(red,(s*1.099,.7,z),(.308,.873,.361),.074,'y')
    band(red,[(.258,1.16,5.33,5.32,.32),(.35,1.244,5.481,5.43,.34),
              (.965,1.252,5.474,5.42,.33),(1.135,1.252,5.452,5.42,.331)],returns=True)
    band(glass,[(1.13,1.252,5.45,5.42,.331),(2.33,1.249,5.422,5.392,.331)])
    band(red,[(2.318,1.253,5.431,5.404,.33),(2.36,1.259,5.455,5.413,.33),
              (2.976,1.255,5.426,5.399,.33),(3.016,1.248,5.416,5.388,.33)],True)
    band(glass,[(3.01,1.246,5.41,5.386,.326),(4.087,1.217,5.23,5.337,.352)])
    band(red,[(4.062,1.223,5.25,5.35,.35),(4.202,1.195,5.187,5.32,.372),
              (4.286,1.079,5.104,5.218,.36),(4.315,.88,4.94,5.11,.34)],True)
    box('Display',(0,2.574,-5.451),(2.228,.615,.151),.094)
    box('Display',(0,2.317,5.412),(1.074,.48,.19),.06)
    box(red,(0,1.732,5.4),(2.02,1.215,.096))
    if interior:
        # The driver looks through the lower black apron of the screen.
        for x in (-.79,.79):
            g.tube('Seal',[(x,1.1,-5.457),(x*1.13,1.7,-5.452),(x*1.23,2.322,-5.412)],.036,6)
        box('Gloss',(0,1.08,-5.474),(1.53,.142,.028),.038)
        box('Trim',(0,.34,-5.473),(1.982,.037,.021))
        # Opaque staircase on the offside and an upper deck front safety rail.
        pane(red,1.713,-2.774,1.24,1.161,1.269)
        box('Moquette',(.759,1.729,-2.774),(.819,1.24,1.146))
        box('BusRail',(0,3.39,-5.16),(2.312,.029,.032))
        for y in (1.78,3.616):
            box('Seal',(0,y,5.295),(.065,1.027,.082))
    for s in (-1,1):
        for z in (-4.919,4.933):
            pane('Seal',1.73,z,1.21,.403,s*1.25)
            pane('Seal',3.547,z,1.076,.304,s*1.23)
        for z in [-3.32,-2.2,-1.12,-.24,1.13,2.41,3.68]:
            pane('Seal',1.727,z,1.21,.084,s*1.25)
        for z in np.linspace(-4,4,8):
            g.tube('Seal',[(s*1.242,3,z),(s*1.21,4.09,z)],.047,4)
        if interior:
            for y in (1.156,2.3,3.035,4.024):
                pane('Gloss',y,.04,.078,9.94,s*(1.21 if y>4 else 1.247))
            for z in (-4.74,-.274,1.16,3.8):
                pane('Amber2',.734,z,.048,.092,s*1.259)
            for z in (-3.4, -.43, 2.38):
                pane('Seal',3.821,z,.025,1.09,s*1.227)
            # Printed theatre campaign on the waist.
            pane('Navy',2.671,.54,.558,6.42,s*1.26)
            if close:
                face='x' if s>0 else '-x'
                for title, size, y, mat in [('THE LAST TRAIN',.269,2.719,'White'),('A NEW WEST END MUSICAL',.095,2.483,'Grip')]:
                    g.put('Body',mat,write(title,size,(s*1.274,y,.54),face,weight=800,gap=.06),fixed=True)
            # Driver mirrors, window returns, rubbing strip and rear radiator.
            g.tube('Seal',[(s*1.032,2.37,-5.36),(s*1.432,2.34,-5.52),(s*1.462,2.113,-5.51)],.026,6)
            box('Grip',(s*1.462,2.058,-5.51),(.172,.311,.099),.034)
            box('Mirror',(s*1.462,2.058,-5.453),(.147,.276,.026),.023)
            pane(red,1.73,4.44,1.225,1.26,s*1.254)
            if close:
                for j in range(12): pane('Trim',1.28+j*.066,4.53,.033,.82,s*1.268)
        for name,m,y,rad in [('Head','Head',.789,.084),('IndicatorF','Amber',.938,.046),
                             ('Tail','Tail',.69,.059),('Brake','Brake',.834,.061),('IndicatorR','Amber',.972,.053)]:
            front=name in ('Head','IndicatorF')
            x,z=s*.931, -5.493 if front else 5.467
            if interior:
                g.disc('Seal',(x,y,z),rad+.029,.062,'z',16)
                g.disc('Rim',(x,y,z),rad+.007,.068,'z',16)
            g.node(name+('L' if s<0 else 'R'),(x,y,z))
            g.disc(m,(x,y,z),rad,.078,'z',[24,10,5][level]);g.node()
        box('Gloss',(s*.932,.805,-5.46),(.29,.49,.069),.054)
        box('Seal',(s*.932,.828,5.444),(.239,.494,.051),.034)
        if interior:
            g.tube('Seal',[(s*.864,1.141,-5.478),(s*.236,1.561,-5.46),(s*.225,2.024,-5.45)],.018,5)
            box('Trim',(s*.302,.625,-5.476),(.607,.064,.048))
    for z,w in [(-4.159,1.497),(.445,1.376)]:
        for edge in (-.5,0,.5):
            pane('Seal',1.311,z+w*edge,2.083,.079,-1.268)
        for y,h in [(.32,.109),(2.273,.134)]: pane('Seal',y,z,h,w,-1.269)
        if interior:
            pane('Grip',.38,z,.05,w,-1.268)
            for sign in [-1,1]:
                pane('BusRail',1.197,z+sign*.095,1.582,.029,-1.23)
                pane('Privacy',.72,z+sign*w*.25,.811,w*.45,-1.265)
    if interior:
        box('Cabin',(0,.936,-4.636),(2.23,.37,1.177),.139)
        for j in range(9): box('Seal',(0,1.197+j*.081,5.46),(1.647,.034,.035))
        decks(g)
        plate(g,-5.479,.442,True,'LQ24 EHR')
        plate(g,5.459,.474,False,'LQ24 EHR')

def decks(g):
    """Real depth behind the windows, overhead light strips, bent rails and a mix of occupied and empty seats."""
    close = g.lod == 0
    for lower,base in [(True,0),(False,1.79)]:
        box=g.box
        box('BusLining',(0,base+2.266,.04),(2.37,.047,10.387))
        for s in [-1,1]:
            box('BusStrip',(s*.746,base+2.229,.04),(.119,.035,10.33))
            for j in range(10 if close else 6):
                z=-4.484+j*(.97 if close else 1.707)
                if lower and ((s>0 and z < -2.18) or z < -3.4 or z > 3.74 or (s<0 and -.55<z<1.34)): continue
                if j%2==0:
                    box('BusRail',(s*.412,base+1.627,z),(.029,1.227,.028))
                box('Moquette',(s*.756,base+1.204,z),(.786,.57,.095),.103,n=1,bevel=0)
                if not close: continue
                box('Moquette',(s*.749,base+.889,z-.184),(.797,.109,.448))
                g.tube('BusRail',[(s*.434,base+1.376,z),(s*.489,base+1.525,z),
                                  (s*.716,base+1.531,z),(s*.74,base+1.451,z)],.019,5)
                k=(j*7+int(s)+9+int(lower)*3)%11
                if k in (0,1,4,6,7,9):
                    person(g,(s*.928,base+1.66+(k%3)*.028,z-.184),['Jacket','Ochre','Wine'][k%3],
                           'Skin' if k%2 else 'Umber',detailed=j==0)
    person(g,(.645,1.68,-4.337),'Navy',driving=True,detailed=close)
    if close:
        g.ring('Plastic',(.645,1.39,-4.81),.206,.021,'z',22,6)
        g.box('Plastic',(.642,1.114,-4.102),(.528,.811,.126),.09,n=2,bevel=0)
