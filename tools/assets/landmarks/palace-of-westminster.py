"""Palace of Westminster, without the adjoining Elizabeth Tower or temporary works.

OSGB plan, in metres, turned 5.6 degrees west of east (the old Hall is another
3 degrees out of square).  Map r1567699, 1 m EA DSM first returns, and views
from Lambeth, Old Palace Yard and New Palace Yard. The river face runs 267 m
including the projecting double pavilions. Between them are 3 runs of 11 bays
on a 5.76–5.9 m pitch. The terrace windows stand on a 4 m base, with the main
cornice at 20 m, flanking ridges 24.3 m, centre 28.4 m and corner shafts 40 m.
Old Palace Yard has two 48 m ranges, their roofs at 29.5, and a 35 m porch.
Hall outside 22.8 x 74.3 m below the gables, eaves 13.2, ridge 27.7 m.
Victoria Tower 20 m square with 4.8 m angle turrets, entrance 15 m high,
crowns 98.5 m, roof lantern 88.5 m and flagstaff 22 m. The Central Tower is
21.8 m across at its foot, the open octagon narrows into a 91 m spire.
Heights of thin tips from published dimensions, missed by the laser.
"""
from lib import *

PALACE = 'r1567699'
site = Site('palace-of-westminster', 'Palace of Westminster', 530275, 179495,
            replaces=[PALACE, 'w367642689', 'w367642699', 'w367642700', 'w367642704',
                      'w367642706', 'w367642724', 'r5465171'], radius=180)
S, DARK, ROOF, GLASS = 'stone-bath', 'stone-dark', 'lead', 'glass-window'
FOOT = min(site.lowest(r - (site.e, site.n)) for r in site.replaces) - 1.6
CORNERS = (-1, 1)


def block(k, x0, x1, y0, y1, z, rise=0, flat=0, gables=(), base=FOOT):
    """The wall stops just inside the eaves. A flat down the ridge is common here."""
    k.box(S, (x0, x1), (y0, y1), (base, z), skip='bottom top' if rise else 'bottom')
    if rise:
        run = (min(x1-x0, y1-y0) - flat) / 2
        k.roof(rect(x1-x0, y1-y0, (x0+x1)/2, y0), z, [(ROOF, run if flat else None, degrees(atan2(rise, run)))],
               top=ROOF if flat else None, gables=gables, gable=S)


def strip(k, width, z, depth=.35, h=.21, y=0, mat=S):
    """A weathered string course, continuous over a row of lights."""
    if k.lod == 2: return
    if k.lod:
        k.box(mat,(-width/2,width/2),(y-depth,y),(z-h,z),skip='back left right')
        return
    k.sweep(mat,[(-width/2,y),(width/2,y)],[(0,0),(depth*.7,h*.3),(depth,h*.4),
            (depth,h*.82),(0,h)],z-h,closed=False,caps=True)


def rib(k,x,y,w,z0,z1,d,fluted=False):
    if fluted and not k.lod:
        a = w/2
        plan = [(-a,0),(-a,-d*.65),(-.74*a,-d*.75),(-.64*a,-d),
                (-.3*a,-d),(-.25*a,-d*.85)]
        k.prism(S,[(x+i,y+j) for i,j in plan+[(-p,q) for p,q in plan[::-1]]],(z0,z1),skip='')
    else:
        k.box(S,(x-w/2,x+w/2),(y-d,y),(z0,z1),skip='back')


def panel(k, x, z, w, h, mat=S, y=None, shade=.48):
    with k.soot(shade):
        k.plate(mat,rect(w,h,x,z),y=-max(.067,k.air) if y is None else y)


def lights(k, x, z, w, h, n=3, y=0, rich=False, rows=2, rise=0):
    """Stone mullions and transoms. Glass is the back plane of the stepped surround."""
    with k.at(x,y,z):
        shape = arch(w,h,'pointed',rise,5) if rise and not k.lod else rect(w,h)
        k.plate(GLASS,shape,y=-k.pick(.06,.12,.25),win=k._ids+1)
        if k.lod:
            if k.lod == 1:
                for i in range(1,n):
                    panel(k,-w*.5+i*w/n,0,.15,h,y=-.26,shade=.9)
                if rows>1: panel(k,0,h*.49,w,.15,y=-.34,shade=.94)
            return
        def head(a):
            return float(np.interp(-a,[-xx for xx,_ in shape[2:]],[zz for _,zz in shape[2:]])) if rise else h
        d = .3 if rich else .23
        for i in range(n+1):
            a = (i/n-.5)*w
            rib(k,a,0,.19 if i in (0,n) else .115,0,head(a),d)
        for j in range(1,rows):
            b = (h-rise*.35)*j/rows
            k.box(S,(-w/2,w/2),(-d-.035,0),(b-.07,b+.07),skip='left right back')
        if rise:
            k.trim(S,shape[2:],[(-.04,0),(-.04,d),(.13,d+.04),(.24,0)],caps=False)
        # A spandrel carved into a pair of foils over each light.
        p = w/n
        for i in range(n):
            a = -w/2+i*p
            top = min(head(a),head(a+p))
            r = min(.65,h*.28,p*.63)
            if rich or not rise:
                with k.at(a,0,top):
                    arc = [(p,-r), (p*.91,-.55*r), (p*.78,-.49*r), (p*.79,-.32*r),
                           (p*.5,-.06*r), (p*.21,-.32*r), (p*.22,-.49*r), (p*.09,-.55*r), (0,-r)]
                    k.plate(S,[(0,.05),(p,.05)]+arc,y=-d*.87)
                    if rich:
                        k.grid(S,[[(u,v,b) for u,b in arc] for v in (-d*.87,0)])
            if rich:
                panel(k,a+p/2,.03,.033,head(a+p/2)-.16,'iron-black',-.104,.7)
        if rich:
            for j in range(1,rows*4):
                b = (h-rise)*j/(rows*4)
                panel(k,0,b,w,.031,'iron-black',-.122,.73)


def band(k,w,z,h,n=4,y=0):
    """Hollow spandrel with a repeated quatrefoil in relief."""
    if k.lod: return
    with k.at(0,y,z):
        panel(k,0,0,w,h,shade=.42)
        for i in range(n):
            a = ((i+.5)/n-.5)*w
            r = min(w/n,h)*.47
            k.trim(S,circle(r,4,a,h/2),[(-r*.29,.114),(-.05,.19),(.035,.137)],closed=True)
            panel(k,a,.5*h-.05,.12,.1,y=-.18,shade=.89)
        for i in range(1,n):
            rib(k,-w/2+i*w/n,0,.11,0,h,.2)


def needle(k, x, y, z, w, h):
    if k.lod == 2:
        k.lathe(S, [(w*.85, z), (0, z+h)], x, y, n=4)
        return
    profile = [(w*.65, 0), (w*.62, .5), (w*.72, .56), (w*.53, .59), (0, 1)]
    if not k.lod:
        profile = [(w*.68, 0), (w*.72, .1), (w*.53, .15), (w*.52, .5),
                   (w*.71, .54), (w*.55, .57), (w*.18, .81), (w*.24, .84), (0, 1)]
    k.lathe(S, [(r, z+h*t) for r,t in profile], x, y, n=4)
    if not k.lod and h>5:
        for turn in (0,90,180,270):
            with k.at(x,y,z,yaw=turn):
                panel(k,0,h*.16,w*.37,h*.32,y=-w*.394-.018,shade=.4)
        k.lathe('gilt',[(w*.046,h*.93),(w*.094,h*.983),(0,h*1.062)],x,y,z,n=4)


def gate(k,width,wall,span,crown,depth,rise,iron=False,arcade=False):
    # Solid spandrel and jambs. The intrados returns the full depth of the opening.
    head = 'pointed' if iron else 'tudor'
    path = arch(span,crown-FOOT,head,rise,k.pick(7,3,1),z=FOOT)
    left,right = -width/2,width/2
    outer = [(left,FOOT)]+path[:1]+path[:0:-1]+[(right,FOOT),(right,wall),(left,wall)]
    k.extrude(S,outer,(0,depth),skip='' if arcade else 'back')
    if not arcade:
        with k.soot(.33 if iron else .77): k.plate('iron-black' if iron else 'timber',path,y=depth-.36)
    if k.lod==2: return
    edge = path[1:]+path[:1]
    factor = min(span/8,1.5)
    profile = [(0,-depth*.68),(.13,-depth*.21),(.27,.15),(.48,.15),(.62,0)]
    if not k.lod:
        profile = [(0,-depth*.91),(.04,-depth*.6),(.18,-depth*.52),(.18,-depth*.42),
                   (.36,-depth*.29),(.37,-.1),(.5,.17),(.64,.17),(.7,.37),(.83,.27),(.91,.0)]
    k.trim(S,edge,[(a*factor,b) for a,b in profile],caps=False)
    if not k.lod and not arcade:
        for x in np.linspace(-span*.45,span*.45,17 if iron else 7):
            k.box('iron-black' if iron else 'timber',(x-.058,x+.058),(depth-.48,depth-.34),
                  (FOOT,crown-rise),skip='back bottom')
        if not iron:
            for sign in CORNERS:
                for level in (.52,2.1):
                    k.trim('timber',rect(span*.39,1.36,sign*span*.223,level),[(0,.02),(.045,.13),(.11,.035)],depth-.452,closed=True)
                k.ball('gilt',.074,sign*.21,depth-.57,1.54,n=6)
        for z in (1.65,(crown-rise)*.63,crown-rise):
            strip(k,span,z,.34,.18,depth-.31,mat='iron-black' if iron else 'timber')


def victoria(k):
    # Large square ashlar shaft. An octagon at each angle climbs past the parapet.
    k.box(S, (-10,10), (-10,10), (17.65,79.7), skip='bottom')
    k.box(S, (-7.25,10), (-7.25,10), (FOOT,17.7), skip='bottom')
    with k.piece() as face:
        for zz in (23.9,47.1):
            for x in (-4.14,0,4.14):
                lights(k,x,zz,3.29,13.83,3,rows=3,rise=2.05)
                if k.lod == 0:
                    k.trim(S,arch(3.5,14,'pointed',2.12,4,x=x,z=zz)[1:]+[(x-1.75,zz)],
                           [(-.09,.18),(.01,.48),(.27,.48),(.45,0)],caps=False)
            if k.lod==2: continue
            for u in (-6.46,-2.07,2.07,6.46):
                rib(k,u,0,.45,zz-1.8,zz+14.8,.6,True)
        for zz in (17.8,22.9,38.9,40.1,44.75,46.2,61.95,63.5,68,71,76.3,79.65):
            if k.lod and zz in (38.9,44.75,61.95,68,76.3): continue
            strip(k,15.75,zz,.67,.55)
        for zz in (() if k.lod==2 else (18.3,40.6,64.1,72.1)):
            for u in range(-4,5):
                x = 1.36*u
                if k.lod: panel(k,x,zz,.86,2.9,shade=.36)
                else:
                    with k.soot(.35): k.plate(DARK,arch(.96,3.15,'pointed',n=2,x=x,z=zz),y=-.12)
                    rib(k,x+.67,0,.23,zz-.3,zz+3.57,.36)
        for u in (() if k.lod==2 else range(-2,3)):
            needle(k,3.15*u,-.16,79.46,.98,3.1 if u%2 else 5)
    for a in range(0,360,90):
        with k.at(yaw=a):
            k.stamp(face,[(0,-10,0)])
            if a in (90,180):
                k.box(S,(-10,10),(-10,-7),(FOOT,17.7),skip='bottom top')
            else:
                with k.at(0,-10):
                    gate(k,19.96,17.7,10.75,15.4,2.79,5,iron=True)
    k.roof(rect(19,19,0,-9.5), 79.5, [(ROOF, 6.6, 39)], top=ROOF)
    k.lathe(ROOF, [(3.2,84.5),(2.9,87),(1,88.5), (0,88.5)], n=8)
    k.lathe('iron-black', [(.27,88),(.14,110.5),(0,110.5)], n=4)
    if not k.lod:
        k.lathe('gilt',[(.15,110.05),(.34,110.21),(0,110.59)],n=6)
        for a in (0,90,180,270):
            with k.at(yaw=a):
                for x in (-4.15,0,4.15):
                    k.extrude(S,[(x-1.6,78.4),(x+1.6,78.4),(x+1.49,81.33),
                            (x+.55,81.69),(x,82.35),(x-.55,81.69),(x-1.49,81.33)],(-10.16,-9.53),skip='')
                    for d in (-.8,0,.8):
                        panel(k,x+d,79.18,.55,1.74,DARK,-10.27,.51)
                    with k.shade(.91):
                        k.lathe('gilt',[(.29,82.05),(.22,82.64),(0,83.1)],x,-10.04,n=5)
                for x in (-6.7,6.7):
                    rib(k,x,-10,.48,FOOT,17.8,.51,True)
                    k.trim(S,circle(.91,8,x,15.31),[(-.18,0),(-.12,.36),(.13,.38),(.23,.05)],-10.34,closed=True)
    for u in CORNERS:
        for v in CORNERS:
            x,y = 9.5*u, 9.5*v
            if k.lod == 2:
                k.lathe(S, [(3.1,FOOT),(3,89),(2.3,94),(0,98.5)], x,y,n=4)
            else:
                k.lathe(S, [(2.45,FOOT),(2.45,78),(2.15,80),(2.15,88.4),
                            (2.35,89),(1.8,89.4),(1.8,93.2),(0,93.5)], x,y,n=8)
                needle(k,x,y,93,2.6,5.5)
                for a,b in circle(2.22,8,x,y,22.5):
                    if not k.lod:
                        k.lathe(S,[(.32,FOOT),(.32,78),(.23,90),(0,94)],a,b,n=4)
                for z in (4.5,17.45,23,39.8,46.3,63.4,70.9,78.5,88.7):
                    if k.lod and z not in (17.45,46.3,78.5): continue
                    k.lathe(S,[(2.25,z-.5),(2.7,z-.2),(2.65,z+.26),(2.1,z+.46)],x,y,n=8)
                if not k.lod:
                    for a in range(0,360,45):
                        with k.at(x,y,yaw=a):
                            for zz,r in ((84,2.1),(89.8,1.78)):
                                with k.soot(.29): k.plate(DARK,arch(1.08,3.42,'pointed',n=2,z=zz),y=-r)
                            for h in (6,11.6,18.6,25,31,37,42,48,54,60,66,73):
                                panel(k,0,h,1.3,3.8,y=-2.31,shade=.68)


def central(k):
    k.lathe(S, [(11.8,FOOT),(11.8,26),(8.6,29),(7.7,51.5),(5,55),(0,55)], n=8)
    if k.lod==2:
        k.lathe(S,[(5,54.9),(4.1,68)],n=8)
    else:
        k.lathe(S,[(5.2,60),(5.15,61.2),(0,61.2)],n=8)
        k.lathe(S,[(0,66.6),(4.8,66.6),(4.65,68),(0,68)],n=8)
        for i in range(8):
            with k.at(yaw=i*45):
                with k.at(0,-8.09,29,tilt=-2.1):
                    panel(k,0,.7,4.45,20.45,y=0,shade=.34)
                    if not k.lod:
                        for a in (-1.6,0,1.6):
                            with k.soot(.41): k.plate(DARK,arch(1.35,18.65,'pointed',n=2,x=a,z=1.25),y=-.16)
                            rib(k,a+.76,0,.22,1.1,20,.34)
                rib(k,1.7,-4.05,.59,53.05,67.2,1.15)
                if not k.lod:
                    rib(k,0,-4.53,.28,53.9,66.95,.29)
                    for level in (58.4,64.6):
                        k.trim(S,arch(3.7,2.38,'pointed',2.12,3,z=level)[1:]+[(-1.85,level)],[(0,0),(-.16,.32),(.16,.5),(.3,0)],-4.4,caps=False)
    k.lathe(S, [(4.3,67),(2.9,71),(0,91)], n=8)
    if not k.lod:
        # Meridional ribs on the stone spire, and the thin rings between its stages.
        for x,y in circle(3.06,8,turn=22.5):
            k.tube(S,[(x,y,70.4),(.07*x,.07*y,89.91)],[.23,.07],n=4,caps=False)
        for h in (72,76,80,84):
            r = (91-h)*.145
            k.lathe(S,[(r-.1,h-.17),(r+.24,h),(r+.16,h+.21),(r-.1,h+.24)],n=8)
        k.lathe('gilt',[(.09,89.7),(.31,90.2),(0,91)],n=6)
    if k.lod < 2:
        for x,y in circle(8.2,8,turn=22.5):
            k.lathe(S, [(1.35,25),(1.13,49.5),(.84,52),(0,60)],x,y,n=6)
            needle(k,x*.55,y*.55,54,1,18)


def river_front(k, length, count, centre=False, top=False):
    pitch = length/count
    high = 24 if centre else 20
    with k.piece() as bay:
        lights(k,0,1.05,1.65,1.95,2,rows=1)
        lights(k,0,4.8,2.95,5.6)
        lights(k,0,11.9,2.95,5.3)
        if centre: lights(k,0,20,2.85,3.35,rows=1)
        if top: lights(k,0,20.1,3.2,6.3,rise=1.3)
        if not k.lod:
            if count==11 and not top:
                band(k,3.6,10.62,1.08,3)
                band(k,3.6,17.6,1.06,4)
            else:
                for z in (10.67,17.6): panel(k,0,z,3.35,.95,shade=.54)
            for sign in CORNERS:
                rib(k,sign*1.72,0,.19,4.1,high,.32)
                panel(k,sign*2.14,4.2,.44,high-5,shade=.62)
            strip(k,2.15,3.23,.22)
        if k.lod < 2:
            rib(k,-pitch*.5,0,.82,FOOT,high+.15,.66,True)
            if not k.lod and count>2:
                with k.at(-pitch*.5):
                    for z in (4.35,10.6,11.9,17.5,high): strip(k,1.08,z,.81,.27)
                k.box(S,(-.45,.45),(-.31,.1),(high-.28,high+.95),skip='bottom')
                needle(k,0,-.15,high+.88,.55,1.6)
    k.stamp(bay,[((j+.5)*pitch-length/2,0,0) for j in range(count)])
    if k.lod == 2: return
    rib(k,length/2,0,.82,FOOT,high+.15,.66,True)
    for z in (4.28,10.55,11.89,17.45,19.36):
        strip(k,length,z,.53,.31)
    if centre: strip(k,length,23.84,.55,.45)
    if not k.lod:
        for j in range(count):
            x = (j+.5)*pitch-length/2
            with k.at(x):
                for i in (-2,-1,1,2):
                    panel(k,i*.81,high-.91,.48,.59,shade=.49)
                if count > 3:
                    with k.soot(.68):
                        k.extrude(ROOF,[(-.58,high),(.58,high),(.58,high+.9),(0,high+1.55),(-.58,high+.9)],(.82,2.6),skip='')
                    panel(k,0,high+.07,.71,.74,DARK,.77,.66)


def pavilion(k, x, y, z):
    block(k,x-5,x+5,y-4.05,y+4.05,z,3.1,2.2)
    with k.at(x+5,y,yaw=90):
        river_front(k,7.9,1,top=True)
    if k.lod<2:
        for sign in CORNERS:
            with k.at(x,y+4.05*sign,yaw=180 if sign>0 else 0):
                for col in (-2.3,2.3):
                    for sill in (4.75,11.95,20.1): lights(k,col,sill,2.75,5.7,3)
                rib(k,0,0,.65,2.2,z+1.45,.56)
        for level in (19.65,27.55,z-.06):
            k.sweep(S,rect(10,8.1,x,y-4.05),[(0,-.4),(.48,-.17),(.48,0),(0,.03)],level)
        if not k.lod:
            with k.at(x+5,y,yaw=90):
                for i in range(-3,4):
                    panel(k,i,27.91,.71,z-28.44,shade=.39)
                    rib(k,i+.49,0,.17,27.47,z+.25,.26)
                for sign in CORNERS:
                    for col in (2.02,2.61,3.21):
                        rib(k,sign*col,0,.21,19.25,27.82,.29)
                    needle(k,sign*2.35,-.15,z-.02,.77,3.22)
        needle(k,x+5,y,z-.08,1.3,6.45)
        for sign in CORNERS:
            needle(k,x,y+sign*4,z-.08,1.33,6.65)
    for u in CORNERS:
        for v in CORNERS:
            a,b = x+u*5, y+v*4
            if k.lod == 2:
                k.lathe(S,[(1.48,FOOT),(1.48,z+3),(0,z+9.4)],a,b,n=4)
            else:
                k.lathe(S,[(1.04,FOOT),(1.04,z+1.6),(.84,z+2),(0,z+2.1)],a,b,n=8)
                needle(k,a,b,z+1.7,1.8,8.5)


def river(k):
    for i,(a,b) in enumerate([(-106,-41),(-33,30),(38,103)]):
        centre = i == 1
        block(k,22 if centre else 20.85,37,a,b,23.8 if centre else 19.9,
              4.5,2.6 if centre else 5.8)
        with k.at(37,(a+b)/2,yaw=90):
            river_front(k,b-a,11,centre)
        if not centre:
            block(k,14.45,21,max(a,-89),min(b,89),24.85 if a>0 else 20.65)
        for j in range(1,11):
            needle(k,37,a+(b-a)*j/11,(23.6 if centre else 19.6),.99,7.5)
    for y in (-37,34): pavilion(k,32,y,32.6)
    # Speaker's and Chancellor's pavilions run back from the river. The towers project over the terrace.
    for y in (-120,117):
        block(k,22.2,37.3,y-13.71,y+13.71,20,3.7,5.4)
        block(k,36.6,47.4,y-6.1,y+6.1,23.9,5,1.7)
        for d in (-10,10): pavilion(k,42.3,y+d,30.3)
        with k.at(47.4,y,yaw=90): river_front(k,12,2,True)
    block(k,-29.4,36.5,-133.9,-126,19.8,3.7,2)
    block(k,-12.1,36.5,122.6,131.5,19.85,3.8,2)
    block(k,-29.8,-1.9,-130,-118.6,23.45)
    with k.at(12.3,131.5,yaw=180): river_front(k,48.3,8)
    with k.at(3.35,-133.9): river_front(k,64.3,11)
    # Granite river wall shields the change in level from bank to water.
    k.box('stone-granite',(36.75,48.65),(-134.5,131.6),(-6.1,.69),skip='bottom')
    if k.lod<2:
        with k.at(48.65,-1.5,yaw=90):
            strip(k,266,.71,.28,.28,mat='stone-granite')
            for j in range(-17,18):
                rib(k,j*5.82,0,.68,-5.7,1.46,.41)
            k.box(S,(-104,104),(-.12,.28),(.61,1.3),skip='bottom')
            strip(k,208,1.51,.26,.3)


def yard_bay(k, pitch, oriel=False, north=False):
    """The Lords front alternates three-sided oriels with four-light windows."""
    w = 2.45 if oriel else 3.32 if not north else 2.23
    y = -.94 if oriel else 0
    if oriel and k.lod<2:
        plan = [(-2,.09),(-1.29,y),(1.29,y),(2,.09)]
        k.prism(S,plan,(6.9,26.77),skip='')
        if not k.lod:
            k.sweep(S,plan,[(0,0),(.25,.18),(.27,.34),(0,.44)],6.83,closed=False)
            for i in (0,2):
                with k.on(plan[i],plan[i+1]):
                    for sill in (7.7,13.55,19.47):
                        lights(k,.62,sill,.83,4.53,1)
    for i,sill in enumerate((7.7,13.55,19.47) if not north else (6.83,11.32,15.8)):
        height = (3.38 if i!=2 else 2.92) if north else 4.52
        lights(k,0,sill,w,height,3 if oriel or north else 4,y if k.lod<2 else 0,
               rich=True,rows=1 if north and i==2 else 2)
        if not k.lod:
            with k.at(0,y):
                if north:
                    panel(k,0,sill-1.04,w,.83,shade=.44)
                    for q in (-.69,0,.69):
                        k.trim(S,circle(.33,4,q,sill-.61),[(-.129,.11),(.03,.17)],closed=True)
                else: band(k,w,sill-1.04,.83,3 if oriel else 4)
                strip(k,w+.34,sill-.04,.42,.22)
                strip(k,w+.34,sill+height+.16,.39,.23)
    if k.lod == 2: return
    top = 20.4 if north else 26.55
    rib(k,-pitch/2,0,1.09,6,top+.54,.89,True)
    if north: needle(k,-pitch/2,-.48,top+.41,1.14,7.3)
    if not k.lod:
        for sign in CORNERS:
            rib(k,sign*(w/2+.19),y,.16,6.57,top-.91,.42)
        with k.at(-pitch/2,-.8):
            for z in ((6.2,10.45,14.95,19.12) if north else (6.5,12.34,18.22,24.21)):
                strip(k,1.19,z,.43,.42)
                panel(k,0,z+.25,.54,.67,shade=.42,y=-.14)
                k.plate(S,[(.28,z+.24),(.28,z+.82),(0,z+1.07),(-.28,z+.82),(-.28,z+.24),
                           (-.17,z+.53),(0,z+.65),(.17,z+.53)],y=-.29)
        with k.at(0,y):
            band(k,w,top-1.5,1.04,4)
            strip(k,w+.36,top-.09,.29,.22)
            for u in (-1,0,1):
                k.box(S,(u*.96-.33,u*.96+.33),(-.18,.24),(top-.25,top+.41))
            needle(k,0,0,top+.33,.51,1.67)


def street(k, door):
    if door:
        with k.at(0,-.73): gate(k,4.32,6.35,3.07,5.63,.94,1.29)
    else:
        lights(k,0,1.64,1.62,2.54,2,rich=True,rows=1)
        if not k.lod:
            k.trim(S,rect(1.79,2.71,0,1.55),[(0,0),(.07,.25),(.15,.24),(.27,.07),(.39,.16),(.47,0)],closed=True)
            strip(k,3.2,6.2,.84,.57)
            strip(k,3.63,6.44,1.05,.27)
    if not k.lod:
        for sign in CORNERS:
            x = sign*2.38
            rib(k,x,0,.42,FOOT,6.31,.38)
            with k.at(x):
                strip(k,.81,2.21,.61,.28)
                strip(k,.84,5.32,.63,.29)
                k.extrude(S,[(-.34,5.35),(.34,5.35),(.49,5.8),(0,6.48),(-.49,5.8)],(-.56,.02))
                panel(k,0,5.58,.38,.33,y=-.625,shade=.34)
        if not door:
            strip(k,5.87,1.27,.33,.31)
            k.box(S,(-2.93,2.93),(-.18,0),(FOOT,1.08),skip='bottom back')


def old_yard(k):
    block(k,-48.6,-39.5,-114,-7.2,26.2,3.35,4.5,gables=(0,2))
    block(k,-39.55,-33.1,-114,-7.2,23.95)
    block(k,-53.2,-39.3,-65,-56,32,3.2,3)
    for y in (-64.6,-56.4):
        for x in (-52.7,-40):
            needle(k,x,y,31.5,1.55,8.65)
    for start in (-8.9,-65.05):
        pitch = 5.9
        with k.at(-48.6,start,yaw=-90):
            for oriel in (False,True):
                with k.piece() as p: yard_bay(k,pitch,oriel)
                k.stamp(p,[((j+.5)*pitch,0,0) for j in range(int(oriel),8,2)])
            for j in range(9):
                needle(k,j*pitch,-.42,26.36,1.04,6.35)
            if k.lod<2:
                for j in range(8):
                    with k.at((j+.5)*pitch): street(k,j==4)
                with k.at(4*pitch):
                    for z in (6.58,12.46,18.37,24.42,26.2):
                        strip(k,8*pitch,z,.65,.36)
    # The Peers' Entrance halfway along the front.
    with k.at(-53.2,-60.5,yaw=-90):
        with k.at(0,-1.05): gate(k,8.96,7.62,5.45,6.7,1.19,2.31)
        for z in (8.27,14.8,21.36): lights(k,0,z,4.9,5.32,5,rich=True)
        lights(k,0,27.46,4.57,3.32,5,rise=1.5,rows=1)
        if k.lod<2:
            for sign in CORNERS:
                rib(k,sign*3.64,0,1.25,FOOT,32.4,1.33,True)
                needle(k,sign*3.64,-.7,32.34,1.49,6)
            for z in (7.95,14.37,20.95,27.4,31.87):
                strip(k,9.38,z,1.41,.52)
            for sign in CORNERS:
                with k.at(sign*4.5,2.2,yaw=sign*90):
                    for z in (1.5,8.2,14.8,21.38,27.3):
                        lights(k,0,z,2.67,3.69,3)


def hall(k):
    # Long, steep hammer-beam roof with a fleche over the north window.
    block(k,-11.4,11.4,0,74.3,13.25)
    # Ridge just to the west of the map centreline in the first returns.
    k.extrude(S,[(-11.4,13.2),(11.4,13.2),(-.95,27.7)],(0,74.3),side=ROOF,skip='')
    for x in (-10.75,10.75):
        block(k,x-3.55,x+3.55,72,81.4,20.3)
        k.lathe(S, [(1.6,19),(1.6,22.6),(0,22.6)],x+2.3*np.sign(x),74,n=8)
        with k.at(x,81.4,yaw=180):
            for h in (10.04,16.08):
                lights(k,0,h,2.02,3.38,2,rise=.8)
            if k.lod < 2:
                for z in (7.01,14.78,20.37):
                    strip(k,7.38,z,.51,.34)
                for j in (-1,0,1):
                    k.box(S,(j*2.69-.78,j*2.69+.78),(-.21,.72),(20.2,21.15))
                for sign in CORNERS:
                    rib(k,sign*2.25,0,.68,7,13.39,.58,True)
                    needle(k,sign*2.25,-.27,13.26,.89,1.56)
                for i in (-1,0,1):
                    panel(k,i*1.81,.25,1.29,5.6,shade=.64)
                    if not k.lod:
                        rib(k,i*1.81+.76,0,.18,FOOT,6.65,.27)
                        k.trim(S,arch(1.43,5.38,'pointed',.85,3,x=i*1.81,z=.72)[2:],
                               [(-.06,.06),(.04,.27),(.13,.13)],caps=False)
                if not k.lod:
                    for sign in CORNERS:
                        with k.at(sign*2.38):
                            strip(k,1.12,9,.94,.59)
                            strip(k,1.19,13.17,.85,.24)
                            panel(k,0,9.39,.43,3.54,y=-.66,shade=.43)
        if k.lod<2:
            with k.at(x+np.sign(x)*3.55,76.7,yaw=np.sign(x)*90):
                for zz in (10.04,16.08): lights(k,0,zz,1.65,3.25,2,rise=.82)
                for z in (7,14.77,20.35): strip(k,9.4,z,.38,.36)
    needle(k,-.95,74,26.4,1.79,8.22)
    with k.at(0,74.31,yaw=180):
        # A deep porch, between the projecting towers, carries the north window.
        with k.at(0,-4.1):
            gate(k,14.55,7.5,6.34,6.31,4.15,2.88)
            strip(k,14.68,7.51,.51,.4)
            if not k.lod: band(k,12.98,6.49,.72,12)
        lights(k,0,7.74,10.77,13.7,9,rich=True,rows=3,rise=5.2)
        if k.lod<2:
            k.trim(S,[(11.3,13.2),(.95,27.75),(-11.25,13.2)],[(0,0),(0,.42),(.42,.42),(.52,-.64)],caps=False)
            strip(k,12.88,7.82,.45,.29)
        if not k.lod:
            for x,h in ((0,21.15),(-3.45,19.11),(3.45,19.11)):
                k.trim(S,arch(3.49,4.85,'pointed',2.2,4,x=x,z=h-4.85)[1:]+[(x-1.745,h-4.85)],
                       [(0,.25),(.06,.44),(.21,.24)],caps=False)
            for j in range(-4,5):
                k.trim(S,arch(1.14,2.81,'pointed',1.05,3,x=j*1.192,z=13.64)[2:],
                       [(0,.21),(.07,.35),(.13,.22)],caps=False)
            for sign in CORNERS:
                for j in range(1,8):
                    a = j/9
                    needle(k,.95+(sign*11-.95)*a,-.2,27.6-14.1*a,.39,1.07)
    block(k,-17.55,-11.3,2.2,66.2,6.5,1.25,1.5)
    block(k,-33,-13,64,77,8.9,2.2,3)
    for y in (14,26,37.2,48,59.6):
        block(k,-21.2,-16.4,y-.94,y+.94,7.7)
        if k.lod<2:
            k.box(S,(-14.3,-11),(y-.71,y+.71),(6.8,14.5))
            needle(k,-13.42,y,14.48,.98,2.53)
    if k.lod<2:
        with k.at(-17.55,34,yaw=-90):
            strip(k,64,6.45,.39,.41)
            strip(k,64,1.01,.44,.33)
        with k.at(-11.4,36,yaw=-90):
            strip(k,69,13.18,.54,.26)
        with k.at(-33,70.5,yaw=-90):
            for x in (-4,0,4):
                lights(k,x,2.3,2.1,4.25,2,rise=1.35)
            strip(k,13,7.32,.43,.35)
    for i in (range(12) if k.lod<2 else range(0,12,2)):
        with k.at(-17.55,5.25+5.1*i,yaw=-90):
            lights(k,0,1.05,2.21,3.58,2,rise=1.16)
        with k.at(-11.4,5.25+5.1*i,yaw=-90):
            lights(k,0,8.39,2.08,3.32,2,rise=1.19)
    with k.at(-23.5,77,yaw=180):
        for j in range(-2,3):
            lights(k,j*3.55,2.9,2.15,3.69,2,rise=1.08)
        strip(k,19.5,7.23,.36,.36)
        with k.at(-4.4,-.88): gate(k,4.24,5.7,3,4.96,1,1.54)


def stephens(k):
    block(k,-29.3,28.3,-6,6.2,27.4,6.15,7,gables=(1,3))
    block(k,-30.3,-2,-6.6,6.85,28.2)
    for x in (-28.7,2.75):
        for y in (-7.25,7.25):
            k.lathe(S, [(2.45,FOOT),(2.45,31.8),(0,32.4)],x,y,n=8)
            needle(k,x,y,31,3.35,9.65)


    with k.at(-30.3,0,yaw=-90):
        with k.at(0,-1.34):
            gate(k,13.46,9.3,6.35,8.24,1.46,3.05)
            if not k.lod:
                lights(k,0,3.31,5.85,4.69,7,y=.98,rows=2,rise=2.93)
                band(k,5.72,2.61,.61,7,y=.91)
                for sign in CORNERS:
                    rib(k,sign*4.86,0,.95,FOOT,9.94,.68,True)
                    needle(k,sign*4.86,-.28,9.71,1.43,3.6)
                    with k.at(sign*4.42):
                        strip(k,2.49,1.11,.94,.36)
                        strip(k,2.49,6.31,.91,.47)
                        band(k,2.36,7.11,1.07,2)
        lights(k,0,10.3,7.68,12.72,7,rise=4.1,rich=True,rows=3)
        if k.lod<2:
            for z in (9.68,24.11,28.22): strip(k,14.71,z,.9,.43)
            for x in (-5.48,5.48):
                rib(k,x,0,1.12,FOOT,28.65,.97,True)
                needle(k,x,-.23,28.63,1.47,4.1)
            if not k.lod: band(k,9.6,24.7,2.05,7)
    # South window facing the Lords and the arcaded return towards Westminster Hall.
    for sign in ((-1,) if k.lod else CORNERS):
        with k.at(-12.73,6.85 if sign>0 else -6.6,yaw=180 if sign>0 else 0):
            for i in range(-2,3):
                x = i*5.6
                for z,h in ((1.39,4.8),(8,7.1),(17.1,8.89)):
                    lights(k,x,z,3.47,h,3,rise=1.61)
                if k.lod < 2:
                    rib(k,x-2.7,0,.93,FOOT,28.6,1.43,True)
                    needle(k,x-2.7,-.64,28.45,1.25,5.9)
            for z in (7,16,27.5): strip(k,28,z,1.16,.54)
    if k.lod < 2:
        for y in (-7.25,7.25):
            if not k.lod:
                for turn in (0,45,90,135,180,225,270,315):
                    with k.at(-28.7,y,yaw=turn):
                        for x in (-.54,.54):
                            rib(k,x,-2.19,.23,FOOT,31.87,.36)
                        for z in (2.2,9.35,17.43,24):
                            panel(k,0,z,.86,4.61,y=-2.34,shade=.53)
            for z in (6.98,15.83,27.35,31.43):
                k.lathe(S,[(2.2,z-.28),(2.68,z),(2.68,z+.26),(2.26,z+.38)],-28.7,y,n=8)


def new_yard(k):
    block(k,-22.4,-7.7,85,131.15,20.3,3.55,3.9)
    # Keep clear of Elizabeth Tower's south-west buttress even below its first string.
    block(k,-22.4,-12,130.9,137.18,20.4,3.3,2.9)
    block(k,-46.9,-22,77.9,85.5,20.6,2.4,2.1)
    with k.at(-22.4,136.88,yaw=-90):
        pitch = 4.69
        with k.piece() as p: yard_bay(k,pitch,north=True)
        k.stamp(p,[((j+.5)*pitch,0,0) for j in range(11)])
        if k.lod<2:
            with k.piece() as p:
                with k.at(0,-7.12):
                    gate(k,pitch,5.82,3.54,4.97,1.46,1.43,arcade=True)
                    strip(k,pitch,5.73,.45,.32)
                    rib(k,-pitch/2,0,.8,FOOT,6.12,.48,True)
                    needle(k,-pitch/2,-.22,6,1.1,2.48)
                    if not k.lod: band(k,pitch-.95,5.61,.49,4)
                lights(k,0,.95,2.31,3,2)
            k.stamp(p,[((j+.5)*pitch,0,0) for j in range(11)])
        else:
            for j in range(11): panel(k,(j+.5)*pitch,0,3.58,4.73,DARK,-7.31,.38)
        k.box(S,(0,51.59),(-7.15,.05),(5.59,6.28))
        for x in (0,51.57): k.box(S,(x-.41,x+.41),(-7,0),(FOOT,5.71),skip='bottom')
    with k.at(-22.15,85.5,yaw=180):
        for j in range(5):
            with k.at(2.45+j*4.8):
                yard_bay(k,4.8,north=True)
                lights(k,0,1.1,2.27,3.66,2)


def courts(k):
    # The two houses, their lobbies and committee rooms around the sunken courts.
    block(k,-19.4,-2.9,-119,-42.6,20.45,5.18,5.6,gables=(0,2))
    block(k,-21,-18.9,-72,-45,12.35)
    block(k,-3.1,-1.4,-106,-45,13.9)
    block(k,-21.1,1.5,-44,-9,10.65)
    block(k,-16.1,-6.2,-44,-9,20.5,6.65,4)
    block(k,-21,1.4,7,28,9.1)
    block(k,-15.3,-6.7,7,28,19.5,7.6,4.9)
    block(k,-25.3,2.9,26,44.4,25.3)
    block(k,-22.5,2.8,42.4,79,13.2)
    block(k,-18.8,-2.2,41,83,25.15)
    block(k,-14,-7.2,41,82,27.1)
    block(k,-22.5,15,78.1,88.9,25.4)
    block(k,-45.1,-35.5,48,78.6,14.25)
    block(k,-44,-37.6,48,78.4,17,3.65,4)
    block(k,-39.4,-20.6,-45.4,-20.5,23.75)
    block(k,-39.3,-17.3,-41,-30.9,29.6)
    block(k,-32.9,-17.1,-88.8,-72,23.6)
    block(k,-32.9,-17.1,-88.6,-81.8,25.9)
    block(k,-33.2,-17.3,-119,-106.7,20)
    block(k,1.25,23,-44.5,-29.2,20.8)
    block(k,1,22.4,26.4,41.6,25.8)
    block(k,-2.1,15,-89.2,-78.25,20.7)
    block(k,11.8,22.25,-30,27,11.15)
    block(k,20.3,23,-30,27,20.05)
    block(k,-2.1,28,-12.45,9.2,12.3)
    block(k,10.4,22.35,-7.4,4,24.5)
    block(k,-1.05,31,-4.25,1,28.15)
    block(k,-1,14,-39,-35,26.4)
    block(k,-49,-24,8,13.3,8.7)
    block(k,-51,-46.8,11,51,8.9)
    block(k,-47.3,-27.8,34,48,8.9)
    block(k,-28,-20.4,8.5,35,9.3)
    for x,y,w,z in [(-18,-36.7,5.8,49.1),(25,-1.6,4.65,47),(24.8,105.6,5.1,42),
                    (24.8,-108,5.1,37.2),(-10,81,7.65,47.2),(-18.4,34.1,4,37.9)]:
        block(k,x-w/2,x+w/2,y-w/2,y+w/2,z-9.6,5.4,w*.32,base=18)
        if k.lod==2:
            needle(k,x,y,z-5,w*.55,7.5)
            continue
        k.lathe(ROOF,[(w*.31,z-5.1),(w*.3,z-1.88),(w*.18,z-.66),(0,z+1.64)],x,y,n=4)
        for a in range(0,360,90):
            with k.at(x,y,yaw=a):
                panel(k,0,z-15,w*.55,4.6,DARK,-w*.5-.11,.28)
                if not k.lod:
                    rib(k,0,-w*.5,.22,z-15.4,z-10.17,.22)
                    strip(k,w+.38,z-9.7,.46,.45,-w*.5)
                    rib(k,-w*.46,-w*.43,.47,z-15.8,z-8.5,w*.11)
                    needle(k,-w*.46,-w*.46,z-8.51,.65,4.29)
                    panel(k,0,z-4.41,w*.35,2.49,DARK,-w*.23-.08,.21)
                    for dx in (-.177,0,.177):
                        rib(k,w*dx,-w*.18,.16,z-4.88,z-1.74,w*.093)
                    for dx in (-.19,.19):
                        rib(k,w*dx,-w*.5,.16,z-15.1,z-10.24,.18)


def floodlights(k):
    # Gold on the terrace and west front, softer light up the tall stone shafts.
    for y in range(-99,101,11):
        k.flood(48.15,y,1.64,(36,y,14.45),2200,16200)
    for y in (-103,100):
        k.flood(48,y,1.68,(44,y*1.16,22),2350,26500)
    for y in (-102,-87,-71,-52,-36,-20):
        k.flood(-66,y,1.55,(-47,y,17),2350,29500)
    for x,y,z in ((-75,-117,2.5),(-39,-155,1.45),(-11,-119,26.8)):
        k.flood(x,y,z,(-39,-124,57),2350,116000)
    for x,y,z in ((15,-1,28.45),(-34,0,34.1)):
        k.flood(x,y,z,(-10,-1.5,48),2450,58500)
    k.flood(-60,101,1.1,(-60,83,12),2600,29000)
    k.flood(-100,1,1.4,(-79,2,16),2300,39000)
    # The end that looks at Westminster Bridge, and the range along New Palace Yard.
    for x in (0,14,28,42): k.flood(x,146,1.6,(x,131,17),2200,22000)
    for y in (-125,-111,111,125): k.flood(61,y,1.6,(49,y,16),2200,22000)    # the pavilions at both ends of the river front
    for x in (-78,-42): k.flood(x,101,1.1,(x,83,12),2600,29000)


def build(k):
    with k.at(yaw=-5.6):
        with k.label('Victoria'), k.at(-39.25,-124.05): victoria(k)
        with k.label('Central'), k.at(-9.95,-1.55): central(k)
        with k.label('river'): river(k)
        with k.label('Old Yard'): old_yard(k)
        with k.label('Hall'), k.at(-63.55,7.9,yaw=-3.1): hall(k)
        with k.label('St Stephen'), k.at(-51.5,.25,yaw=-3.1): stephens(k)
        with k.label('New Yard'): new_yard(k)
        with k.label('courts'): courts(k)
        floodlights(k)


export(site, build, 'Victoria Tower 98.5 m plus flagstaff, Central Tower 91 m. Elizabeth Tower occupies its own site at the north end of the arcade.')
