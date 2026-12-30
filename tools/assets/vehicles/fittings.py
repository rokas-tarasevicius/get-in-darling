"""Common fittings. The little signwriter's alphabet uses a 4 x 6 grid."""
from geometry import *

glyphs = {
    'A':'0611203146 1333', 'B':'06003041332303 23444606',
    'C':'401001051646','D':'06002041452606','E':'40000646 0333','F':'400006 0333',
    'G':'411001051636454323','H':'0006 0343 4046','I':'0040 2026 0646',
    'J':'4045361605','K':'0006 400346','L':'000646','M':'0600234046','N':'06004640',
    'O':'103041453616050110','P':'06003041423303','Q':'103041453616050110 2446',
    'R':'06003041423303 2346','S':'40100102133344453606','T':'0040 2026',
    'U':'000516364540','V':'002640','W':'0006234640','X':'0046 4006','Y':'002340 2326','Z':'00400646',
    '0':'103041453616050110','1':'112026 1636','2':'01103041420646','3':'00304132453606 1332',
    '4':'3630 300343','5':'4000033344453606','6':'30100205163645443303',
    '7':'004016','8':'103041423313020110 1304051636454433','9':'43130201103041443616',
    '.':'2526','£':'411001150646 0333','-':'0343'
}

def lettering(g,m,text,x,y,z,height,front=False,width=.64,stroke=.135):
    sign = -1 if front else 1
    advance = (width+stroke*2.5)*height
    for i,c in enumerate(text):
        cx = x+sign*(i-(len(text)-1)/2)*advance
        for line in glyphs.get(c,'').split():
            v = np.array([(cx+sign*(int(a)/4-.5)*width*height,y+(.5-int(b)/6)*height,z)
                         for a,b in zip(line[::2],line[1::2])])
            for a,b in zip(v,v[1:]):
                t = unit(b-a)*height*stroke*.5
                d = np.cross((0,0,sign),t)
                g.face(m,[a-t-d,b+t-d,b+t+d,a-t+d])

def plate(g,z,y,front=False,text='DA26 LNG'):
    s = -1 if front else 1
    g.node('PlateFront' if front else 'PlateRear',(0,y,z))
    if not g.lod:
        g.box('Seal',(0,y,z),(.552,.142,.024),.018,n=2)
    g.box('White' if front else 'Yellow',(0,y,z+s*.015),(.518,.11,.012),.009,n=1)
    if not g.lod:
        lettering(g,'Black',text,0,y,z+s*.022,.077,front,.48,.116)
    g.node()

def wheel(g,side,x,y,z,r,w,name,spokes=7):
    g.node('Wheel'+name,(side*x,y,z))
    p = np.array((side*x,y,z))
    outside = side*(x+w*.5)
    n = [36,16,8][g.lod]
    if g.lod==2:
        g.disc('Rubber',p,r,w,n=n)
        g.face('Alloy',[(outside+side*.002,y+r*.57*sin(i*2*pi/n),z-side*r*.57*cos(i*2*pi/n)) for i in range(n)])
        g.node()
        return
    profile = [(-.46,.63),(-.5,.76),(-.47,.92),(-.36,.99),(-.24,1),(.24,1),
               (.36,.99),(.47,.92),(.5,.76),(.46,.63)]
    if g.lod==1:
        profile = [(-.47,.67),(-.46,.93),(-.37,1),(.37,1),(.46,.93),(.47,.67)]
        n=12
    g.lathe('Rubber',p,[(u*w,v*r) for u,v in profile],n=n)
    q = (outside-side*.013,y,z)
    g.disc('Steel',q,r*.64,.014,n=n)
    g.disc('Alloy',(outside,y,z),r*.22,.02,n=n)
    if g.lod==0:
        g.ring('Chrome',(outside,y,z),r*.62,.009,n=n,k=5)
        g.ring('Trim',(outside,y,z),r*.78,.002,n=n,k=4)
        g.ring('Steel',(outside+side*.012,y,z),r*.2,.004,n=24,k=4)
        for i in range(5):
            a=i*2*pi/5
            g.disc('Chrome',(outside+side*.012,y+cos(a)*r*.148,z+sin(a)*r*.148),.011,.009,n=6)
        for d in (-.18,0,.18):
            g.ring('Seal',p+(d*w,0,0),r-.002,.0028,n=n,k=4)
    for i in range(spokes):
        a = i*2*pi/spokes
        for twist in ([-1,1] if g.lod==0 else [0]):
            g.face('Alloy',[(outside+side*u,y+cos(a+side*t)*r*v,z+sin(a+side*t)*r*v)
                           for u,v,t in [(.012,.17,-.18),(.002,.614,twist*.11-.07),
                                         (.002,.614,twist*.11+.07),(.012,.17,.18)]])
    g.node()

def taxi_light(g,y,z):
    g.box('Seal',(0,y+.006,z),(.53,.052,.211),.025,n=2)
    g.node('RoofLight',(0,y+.081,z))
    g.box('Hire',(0,y+.081,z),(.487,.132,.159),.048,n=4)
    if g.lod<2:
        for front in (True,False):
            lettering(g,'Black','TAXI',0,y+.081,z+(-.081 if front else .081),.087,front,.79,.17)
    g.node()
