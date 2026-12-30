"""St Martin-in-the-Fields, James Gibbs, 1722–26. Plan w30734422 on
bearing 088.08. Church body 41.9 x 25.1 m. West porch 19.0 across by
7.35 deep. Laser eaves 14.45 m, ridge 18.04, floor 1.66 above the
13.84 m OD origin. Six columns of diameter 1.08 m on 3.48 m centres.
Seven bays in the flanks, five at the nave and paired orders at the ends.
Crypt pavilion w31467151, 9.6 x 7.4 m and 6 m above the north yard.

Steeple 192 feet (58.52 m) above church floor per Survey of London.
The last 6 m disappear from the 1 m raster. The square is 8.36 m across
at the oculi, bell louvres 2.04 x 4.89 m, clock centres 32.45 m, dial
diameter 2.54 m. Open octagon from 34.0 to 40.9 m. Spire pierced at
three levels. Upper ratios scaled on the December 2025 face-on spire
photograph, portico and railings from St Martin's Place and Duncannon St.
"""
from lib import *

site=Site('st-martins','St Martin-in-the-Fields',530102.7,180541.3,
          replaces=['w30734422','w31467151'],radius=85)
P,D,L,B,G,F='stone-portland','stone-dark','lead','iron-black','glass-window','gilt'
T='iron-painted'
SIDES=(-1,1)
FACES=(0,90,180,270)
BASE=-3
FLOOR=1.66
ORDER=12.21
CROWN=14.51


def box(k,mat,x,y,w,d,z,h,bv=0,skip='bottom'):
    k.box(mat,(x-w/2,x+w/2),(y-d/2,y+d/2),(z,h),bevel=bv,skip=skip)


def square(k,width,z,h,mat=P):
    box(k,mat,0,0,width,width,z,h,skip='')


def band(k,r,z,h,p=.16):
    if k.lod==2: return
    k.moulding(P,rect(r*2,r*2,0,-r),z,h,p)


def dial(k,i):
    with k.at(0,-3.52,32.45):
        n=k.pick(48,16,10)
        with k.tint('#6096a6'):
            k.extrude(T,circle(1.29,n),(-.16,.23),skip='back')
        if k.lod<2:
            k.trim(P,circle(1.32,n),[(0,0),(0,.23),(.09,.29),(.19,.29),(.24,-.18)],closed=True)
            with k.shade(.88):
                for r in (.81,1.22):
                    k.trim(F,circle(r,n),[(-.023,0),(-.023,.04),(.023,.04),(.023,0)],y=-.17,closed=True)
                for a,t in enumerate('XII I II III IIII V VI VII VIII IX X XI'.split()):
                    with k.at(roll=30*a), k.at(z=1.012):
                        if not k.lod: k.numeral(F,t,.299,proud=.039,y=-.19,weight=.137)
                        else: k.plate(F,rect(.092,.3,0,-.15),y=-.24)
                if not k.lod:
                    for a in range(60):
                        with k.at(roll=6*a): k.plate(F,rect(.018,.053,0,1.158),y=-.212)
                    for a in range(8):
                        with k.at(roll=a*45):
                            k.plate(L,[(-.011,.16),(.011,.16),(.043,.59),(0,.78),(-.043,.59)],y=-.191)
        with k.at(y=-.24), k.shade(.98):
            k.hands(str(i),.78,1.16,F,gap=k.pick(.065,.09,.135))


def pier(k,x,z,h,w,d):
    box(k,P,x,-d*.34,w,d,z,z+h,skip='back bottom')
    if k.lod==2: return
    for r,a,b in ((1.26,0,.24),(1.13,.24,.39),(1.07,h-.82,h-.73),(1.28,h-.26,h)):
        box(k,P,x,-d*.43,w*r,d*r,z+a,z+b,.018,skip='back')
    if k.lod==0:
        for i in range(5):
            u=x+w*(i-2)/5
            k.extrude(P,[(u-.05,z+h-.74),(u+.05,z+h-.74),(u+w*.115,z+h-.33),
                       (u,z+h-.22),(u-w*.115,z+h-.33)],(-1.19*d,-.44*d),skip='back')


def oculus(k,z,r,y=0):
    n=k.pick(40,20,10)
    with k.at(y=y,z=z):
        k.plate(B,circle(r,n),y=-k.pick(.042,.08,.15))
        if k.lod==2: return
        k.trim(P,circle(r,n),[(0,0),(0,.16),(.06,.2),(.095,.18),(.14,.2),(.2,0)],closed=True)
        if not k.lod:
            for j in range(-3,4):
                u=j*r/4
                a=sqrt(r*r-u*u)
                k.plate(L,rect(.044,2*a,u,-a),y=-.103)
                k.plate(L,rect(2*a,.042,0,u-.021),y=-.12)


def belfry(k):
    square(k,8.36,14.38,22.02)
    band(k,4.18,21.62,.48,.39)
    square(k,7.55,21.94,29.97)
    band(k,3.775,22.18,.29,.26)
    band(k,3.775,29.2,.75,.48)
    square(k,6.62,29.88,33.36)
    for i,a in enumerate(FACES):
        with k.at(yaw=a):
            oculus(k,19.25,1.16,-4.18)
            with k.at(y=-3.78):
                if k.lod<2:
                    for x in (-3.33,-2.43,2.43,3.33): pier(k,x,22.36,6.89,.73,.37)
                    k.lathe(P,[(.32,29.91),(.22,30.19),(.47,30.67),(.43,30.92),(.17,31.18),(0,31.55)],3.18,.6,n=10)
                    with k.at(y=-.13):
                        ring=arch(2.04,4.89,z=23.12,n=k.pick(9,5,2))
                        k.trim(P,ring,[(0,0),(0,.19),(.21,.21),(.33,-.18)],closed=True)
                        if not k.lod:
                            for j in range(17):
                                z=23.26+j*.275
                                w=2*sqrt(max(0,1.02**2-max(z-26.91,0)**2))
                                if w>.09: box(k,L,0,-.063,w,.093,z,z+.075,skip='back')
                            for z in np.arange(23.19,26.91,.49):
                                for side in SIDES: box(k,P,1.174*side,-.15,.35,.32,z,z+.26,skip='back')
                k.plate(B,arch(2.04,4.89,z=23.12,n=k.pick(9,5,2)),y=-k.pick(.061,.09,.17))
            if k.lod==2:
                box(k,P,3.23,-3.23,.61,.61,29.71,31.34)
            if k.lod<2:
                path=[(-3.39,33.08),(-2.12,33.08),*[(1.59*cos(t),32.45+1.59*sin(t)) for t in np.linspace(2.65,.49,14)],(2.12,33.08),(3.39,33.08)]
                k.trim(P,path,[(-.12,-.22),(-.12,.18),(.12,.28),(.27,.26),(.27,-.22)],y=-3.34)
            dial(k,i)
    # Slender, genuinely open lantern. The architraves link the eight piers.
    k.lathe(P,[(3.41,33.01),(3.41,34.07),(2.61,34.71),(2.54,35.07),(0,35.07)],n=8,angle=22)
    for i,w in k.edges(circle(2.48,8,turn=22.5)):
        if k.lod==2:
            box(k,P,0,.11,.65,.44,34.93,40.18)
            box(k,P,0,.11,.37,.38,40.42,41.45)
            continue
        hole=arch(1.17,3.02,z=35.46,n=k.pick(9,3,2),x=w/2)
        k.extrude(P,rect(w,5.04,w/2,35.02),(0,.32),holes=[hole],skip='')
        k.trim(P,hole,[(0,0),(0,.095),(.145,.134),(.183,0)],closed=True)
        k.column(P,5.12,.176,0,0,34.88,order='doric')
        k.lathe(P,[(.18,40.61),(.28,40.99),(.22,41.14),(0,41.5)],n=7)
    k.lathe(P,[(0,39.96),(2.41,39.96),(2.86,40.42),(2.71,40.63),(2.08,40.74),(1.79,41.47),
               (1.79,42.88),(2.07,43.15),(1.63,43.53)],n=8,angle=18)
    k.lathe(P,[(1.63,43.46),(.48,55.79),(.26,56.48),(0,56.54)],n=8,angle=20)
    if k.lod==2:
        for a in range(0,360,45):
            with k.at(yaw=a):
                for z,r in ((45.29,.33),(48.86,.27),(52.24,.2)):
                    y=1.63-(z-43.46)*1.15/12.33
                    k.plate(B,circle(r,6,z=z),y=-y-.11)
    if k.lod<2:
        for a in range(0,360,45):
            with k.at(yaw=a):
                for z,r in ((42.04,.25),(45.29,.33),(48.86,.268),(52.24,.205)):
                    y=1.79 if z<43 else 1.63-(z-43.46)*1.15/12.33
                    with k.at(0,-y*cos(pi/8)-.084,z,tilt=-5.1):
                        k.plate(B,circle(r,12))
                        if not k.lod: k.trim(D,circle(r,16),[(0,-.1),(0,.09),(.07,.11),(.11,-.11)],closed=True)
                k.tube(P,[(.61,-1.48,43.54),(.18,-.46,55.79)],.067,n=5)
        for z in (44.1,47.52,51.12,54.03):
            r=1.63-(z-43.46)*1.15/12.33
            k.lathe(P,[(r+.01,z),(r+.09,z+.086),(r+.075,z+.24),(r-.045,z+.29)],n=8,angle=19)
    with k.shade(.9):
        k.lathe(F,[(.16,56.31),(.2,56.71),(.12,56.94),(.12,60.18),(0,60.18)],n=k.pick(12,8,4))
        k.ball(F,.38,z=57.42)
        if k.lod<2:
            k.extrude(F,[(-.96,58.39),(-.28,58.66),(.09,58.7),(.81,59.4),(.94,58.78),(.18,58.52),(-.68,58.45)],(-.044,.044),skip='')
            box(k,F,0,0,.83,.11,59.56,59.72,skip='')


def light(x,z=6.55,w=2.32,h=4.38,head='round'):
    return Window(x,z,w,h,head,rise=.24 if head=='segment' else None,frame=L,bar=.029,bars=(7,12 if h>4 else 7),
                  reveal=.34,sill=.28,lit=.56+(x*.37+z*.21)%.34,surround=.22,hood=.14,keystone=.36)


def door(x):
    return Window(x,FLOOR,1.91,3.24,fill='timber',frame=B,bars=(2,2),bar=.055,reveal=.44,surround=.24,proud=.2)


def voussoirs(k,x,z,w,h):
    if k.lod: return
    r=w/2
    with k.at(x,0,z+h-r):
        with k.piece() as stone:
            k.extrude(P,[(-.14,r+.04),(.14,r+.04),(.19,r+.43),(-.19,r+.43)],(-.216,.03),bevel=.015)
        k.stamp(stone,[place(roll=18*i) for i in (-5,-3,-1,1,3,5)])
    for s in SIDES:
        for p in np.arange(z+.34,z+h-r-.29,.64):
            box(k,P,x+s*(r+.225),-.09,.37,.229,p,p+.32,skip='back')


def relief(k):
    # Arms on the west pediment. The shield and supporters stand in high
    # relief against the recessed tympanum. Seen from twenty metres below.
    if k.lod==2: return
    with k.at(0,-24.69,15.13):
        shield=[(-.92,1.27),(-.76,.28),(0,-.08),(.76,.28),(.92,1.27),(0,1.5)]
        k.extrude(P,shield,(-.32,.08),bevel=.05)
        k.trim(P,shield,[(-.08,0),(-.05,.08),(.08,.1),(.11,-.04)],-.31,closed=True)
        k.extrude(P,[(-.5,1.46),(-.67,1.97),(-.37,1.82),(0,2.19),(.37,1.82),(.67,1.97),(.5,1.46)],(-.31,.02))
        for s in SIDES:
            with k.at(mirror=s<0):
                k.extrude(P,[(.86,.08),(1.31,.73),(1.03,1.31),(1.39,1.67),(1.97,1.33),(2.11,.74),(2.63,.49),(2.48,0),
                             (1.87,.11),(1.7,.45),(1.32,.06)],(-.24,.12),bevel=.051)
                if not k.lod:
                    for p in [[(.58,.79),(1.42,1.05),(1.76,.55),(2.23,.76),(2.69,1.05),(2.79,.77)],
                              [(1.53,1.44),(1.25,1.48),(1.03,1.27)],[(.07,.02),(.73,-.14),(1.59,.01),(2.7,-.17)]]:
                        k.tube(P,[(x,-.29,z) for x,z in p],.112,n=7)
                    k.ball(P,.28,1.51,-.22,1.42,squash=.92)
        if not k.lod:
            box(k,P,0,-.36,.12,.12,.05,1.44,skip='back')
            box(k,P,0,-.36,1.73,.13,.7,.81,skip='back')


def portico(k):
    box(k,P,0,-20.88,19.24,7.81,BASE,FLOOR)
    box(k,P,0,-20.88,19.1,7.78,ORDER-.035,CROWN,skip='')
    with k.piece() as shaft: k.column(P,ORDER-FLOOR,.537,order='corinthian')
    k.stamp(shaft,[(x,-23.94,FLOOR) for x in np.linspace(-8.7,8.7,6)]+[(x,-20.61,FLOOR) for x in (-8.7,8.7)])
    if k.lod==2:
        box(k,P,0,-26.41,19.24,3.67,BASE,.66)
        for sign in SIDES:
            box(k,P,11.16*sign,-22.64,3.17,10.57,BASE,.91)
            box(k,P,12.31*sign,3.55,1.19,42.43,14.24,15.45,skip='')
            box(k,P,9.37*sign,-20.76,.52,7.23,14.37,15.48,skip='')
        return
    # Continuous returns around the two corners of the portico.
    for i in range(11):
        w=9.62+.349*i
        k.sweep(P,[(-w,-17.36),(-w,-24.785-.349*i),(w,-24.785-.349*i),(w,-17.36)],
                [(.349,-.177 if i<10 else BASE),(.349,-.008),(.33,.011),(0,.011)],
                FLOOR-.171*i,closed=False,caps=False)
    k.entablature(P,rect(19.1,7.78,0,-24.77),ORDER,CROWN-ORDER,.72)
    for sign in SIDES:
        k.balustrade(P,[(sign*9.31,-24.38),(sign*9.31,-17.17)],CROWN-.03,.99,False,pier=3.7,spacing=.415,w=.435)
    k.moulding(P,rect(19.24,7.81,0,-24.785),1.27,.37,.21,'coping')
    for s in SIDES:
        with k.at(mirror=s<0):
            k.railing(B,[(8.76,-22.92),(8.76,-21.31)],FLOOR,1.69,spikes=True)
            for x in (3.46,8.78):
                k.railing(B,[(x-1.18,-23.97),(x+1.18,-23.97)],FLOOR,1.72,spikes=True)
                box(k,B,x,-24.04,2.35,.088,2.01,3.24,skip='')
                if not k.lod:
                    for i,c in enumerate(('#a35549','#f2e6ca','#2c6c77')):
                        with k.tint(c): k.plate('paint',rect(.694,.97,x+(i-1)*.746,2.14),y=-24.112)
            k.tube(B,[(1.08,-28.04,-.15),(1.08,-28.04,1.26),(1.08,-24.69,2.66),(1.08,-24.69,1.58)],.041,n=6)
    if not k.lod:
        for x in np.linspace(-7.84,7.84,9):
            for y in (-18.42,-20.31,-22.2):
                with k.soot(.77): k.floor(D,rect(1.51,1.52,x,y-.76),z=ORDER-.08,down=True)
                k.sweep(P,rect(1.54,1.55,x,y-.775),[(0,.01),(0,-.17),(.12,-.17),(.12,.01)],ORDER-.035)
                k.lathe(P,[(0,-.19),(.191,-.14),(.23,-.04)],x,y,ORDER,n=10)
        with k.soot(.72): k.text(D,'D SACRAM AEDEM S MARTINI PAROCHIANI EXTRUI FECERUNT A D MDCCXXVI',0,13.08,.294,y=-24.82)
        k.tube(L,[(-1.3,-22.83,17.49),(-1.3,-22.83,25.73)],.054,n=6)
        for x in (-3.6,1.4):
            k.tube(B,[(-1.3,-22.83,21.03),(x,-22.83,18.1-.369*abs(x))],.017,n=4)


def attached_column(k):
    # The middle order is flat but the pairs enclosing the entrances
    # have three-quarter shafts. Round foot and curling leaf capitals.
    k.lathe(P,[(.695,FLOOR),(.695,1.85),(.64,1.92),(.568,1.96),(.606,2.06),
               (.52,2.17),(.52,5.86),(.452,11.09),(.499,11.16),(.467,11.21),
               (.615,11.92)],n=k.pick(16,6,4),arc=(161,379))
    box(k,P,0,0,1.32,1.32,11.91,ORDER,skip='top back')
    if k.lod: return
    for a in range(-90,91,30):
        with k.at(yaw=a):
            k.extrude(P,[(-.04,11.19),(.04,11.19),(.145,11.68),(0,11.84),(-.145,11.68)],(-.626,-.385))
    for sign in SIDES: k.ball(P,.145,sign*.521,-.522,11.811)


def flank(k):
    run=41.92
    obs=[]
    for i in range(7):
        x=(i+.5)*run/7
        obs.append(light(x))
        obs.append(door(x) if i in (0,6) else light(x,2.74,1.91,2.35,'segment'))
        if k.lod<2:
            voussoirs(k,x,6.55,2.32,4.38)
            if i in (0,6):
                with k.at(x):
                    k.pediment(P,2.66,.55,5.06,.24,.18,y=-.19,deep=.09)
                    box(k,P,0,-.156,2.87,.42,4.92,5.14,skip='back')
            else:
                box(k,P,x,-.122,3.04,.26,6.37,6.58,skip='back')
                for a in SIDES: box(k,P,x+a*1.18,-.081,.31,.21,6.05,6.42,skip='back')
    k.wall(P,rect(run,CROWN-BASE,run/2,BASE),obs)
    if k.lod<2:
        with k.piece() as column: attached_column(k)
        k.stamp(column,[(x,-.134,0) for x in (1.01,5.61,run-5.61,run-1.01)])
    else:
        for x in (1.01,5.61,run-5.61,run-1.01): pier(k,x,FLOOR,ORDER-FLOOR,.99,.63)
    for x in (6.79,run-6.79): pier(k,x,FLOOR,ORDER-FLOOR,.89,.45)
    if k.lod<2:
        for i in range(2,6):
            pier(k,i*run/7,FLOOR,ORDER-FLOOR,.88,.29)
        if not k.lod:
            for j in range(1,6):
                x=(j+.5)*run/7
                # Alternating projecting blocks in the straight jambs, with
                # the same rustication fanning out over the segmental heads.
                for side in SIDES:
                    for z in (3,3.56,4.12,4.68):
                        box(k,P,x+side*1.129,-.134,.441,.32,z,z+.272,skip='back')
                for u in range(-2,3):
                    with k.at(x+u*.416,z=5.06-.041*u*u,roll=10*u):
                        k.extrude(P,[(-.115,0),(.115,0),(.21,.39),(-.21,.39)],(-.25,.05))
                for s in SIDES:
                    for z in np.arange(1.91,11.56,.46):
                        box(k,P,x+s*1.914,-.046,.09,.12,z,z+.385,skip='back')
            for j in (0,6):
                x=(j+.5)*run/7
                for x1 in (x-.51,x+.51):
                    for z in (2,3.31):
                        box(k,'timber',x1,.364,.78,.1,z,z+1.13,.034,skip='back')
        block=[(0,0),(run,0)]
        k.moulding(P,block,5.86,.16,.14,'string',closed=False)
        k.moulding(P,block,1.37,.29,.37,'plinth',closed=False)
        box(k,P,run/2,.21,run,.69,CROWN-.06,15.44)
        for j in range(7):
            w=run/7-.79
            x=(j+.5)*run/7
            with k.shade(.43): k.plate(P,rect(w,.64,x,14.65),y=-.214)
            box(k,P,x,-.035,run/7,.59,15.32,15.52,skip='')
            if not k.lod:
                with k.piece() as p: k.lathe(P,[(.11,14.64),(.07,14.81),(.135,14.91),(.06,15.21),(.11,15.34)],n=5)
                k.stamp(p,[(xx,-.31,0) for xx in np.linspace(x-w/2+.19,x+w/2-.19,14)])
        k.entablature(P,block,ORDER,CROWN-ORDER,.63,closed=False)


def ends(k,east):
    if east:
        obs=[light(12.55,3.02,2.94,7.89)]
        for side in SIDES:
            x=12.55+side*7.55
            obs.extend([light(x),light(x,2.74,1.91,2.35,'segment'),light(12.55+side*2.95,3.02,1.43,5.33,'flat')])
            for dx in (4.38,10.35,11.84): pier(k,12.55+side*dx,FLOOR,ORDER-FLOOR,1.01,.31)
            voussoirs(k,x,6.55,2.32,4.38)
            box(k,P,12.55+side*2.91,-.24,2.49,.52,8.34,8.68,skip='back')
            if not k.lod:
                with k.at(12.55+side*2.95):
                    for j in SIDES:
                        pier(k,.946*j,3.02,5.36,.319,.41)
                    k.moulding(P,[(-1.185,-.39),(1.185,-.39)],8.51,.247,.292,closed=False)
                for z,h in ((2.38,2.77),(6.66,4.12)):
                    panel=rect(.77,h,12.55+side*11.09,z)
                    with k.soot(.81): k.plate(P,panel,y=-.085)
                    k.trim(P,panel,[(0,0),(0,.18),(.07,.196),(.1,0)],closed=True)
        if k.lod<2:
            k.entablature(P,[(0,0),(25.1,0)],ORDER,CROWN-ORDER,.65,closed=False)
            voussoirs(k,12.55,3.02,2.94,7.89)
            box(k,P,12.55,-.195,9.06,.45,2.74,3.04,skip='back')
            # The oval in Shirazeh Houshiary's east window, with the
            # warped cross around it.
            with k.at(12.55,-.38,5.63):
                k.plate('marble',circle(.59,k.pick(24,12,6)))
                k.trim(L,circle(.64,24),[(-.058,0),(0,.09),(.058,0)],closed=True)
                if not k.lod:
                    for sign in SIDES:
                        k.tube(L,[(.164*sign,.02,-2.59),(.311*sign,.02,-1),(.605*sign,.02,0),
                                  (.311*sign,.02,1.18),(.136*sign,.02,4.56)],.038,n=5)
                        k.tube(L,[(-1.47,.019,.283*sign),(-.69,.019,.405*sign),(0,.019,.63*sign),
                                  (.69,.019,.405*sign),(1.47,.019,.283*sign)],.039,n=5)
    else:
        obs=[door(x) for x in (5.58,12.55,19.52)]
        for x in (5.58,19.52): obs.append(light(x))
        if k.lod<2:
            for x in (1.52,12.55,23.58):
                block=rect(2.54,4.72,x,6.39)
                with k.soot(.78): k.plate(P,block,y=-.07)
                if not k.lod: k.trim(P,block,[(0,0),(0,.13),(.14,.14),(.19,0)],closed=True)
            for x in (5.58,12.55,19.52):
                with k.at(x):
                    box(k,P,0,-.19,2.71,.39,4.87,5.08,skip='back')
                    if not k.lod:
                        for side in SIDES:
                            for z in (1.82,2.81,3.8):
                                box(k,'timber',side*.47,.395,.779,.13,z,z+.81,.034,skip='back')
        for x in (1.36,3.66,8.91,16.19,21.44,23.74): pier(k,x,FLOOR,ORDER-FLOOR,1.02,.31)
        if k.lod<2:
            for x in (5.58,12.55,19.52):
                with k.at(x): k.pediment(P,2.78,.53,5.06,.24,.2,y=-.22,deep=.06)
            for x in (1.52,23.58):
                box(k,P,x,-.25,3.22,.6,ORDER,CROWN)
                box(k,P,x,.155,3.14,.57,CROWN-.06,15.49)
                if not k.lod:
                    k.entablature(P,[(x-1.58,-.55),(x+1.58,-.55)],ORDER,CROWN-ORDER,.61,closed=False)
    k.wall(P,rect(25.1,CROWN-BASE,12.55,BASE),obs)


def nave(k):
    with k.at(-12.55,-17.36): ends(k,False)
    with k.at(12.55,24.56,yaw=180): ends(k,True)
    with k.piece() as wall: flank(k)
    k.stamp(wall,[(12.55,-17.36,0,90),(-12.55,24.56,0,-90)])
    k.floor(L,rect(25.1,41.92,0,-17.36),z=CROWN)
    if k.lod<2:
        for s in SIDES:
            box(k,P,s*6.91,-18.32,.84,.84,14.45,17.28)
            box(k,L,s*6.91,-18.32,1.03,1.03,17.22,17.42,skip='')
            box(k,P,s*6.81,22.63,.91,.91,14.42,16.85)
            box(k,P,s*6.81,22.63,1.12,1.12,16.78,17.04,skip='')
        box(k,P,0,22.65,.91,.91,14.5,19.08)
        box(k,P,0,22.65,1.17,1.17,19.07,19.28,skip='')
    ridge=18.05
    k.extrude(L,[(-9.63,CROWN-.08),(9.63,CROWN-.08),(0,ridge)],(-23.81,23.64),skip='front back')
    for y,a in [(-24.76,0),(24.58,180)]:
        with k.at(y=y,yaw=a):
            k.extrude(P,[(-9.61,CROWN-.03),(9.61,CROWN-.03),(0,ridge)],(.22,1.06),skip='')
            if k.lod<2:
                if not k.lod:
                    for sign in SIDES:
                        for i in range(16):
                            x=(i+.5)*.585
                            with k.at(x*sign,-.26,17.836-x*.369,roll=20.29*sign):
                                box(k,P,0,0,.195,.49,-.281,-.09,skip='back')
                k.pediment(P,19.24,3.55,CROWN,.58,.49,deep=.17)
                if a: oculus(k,15.78,.57)
    relief(k)
    portico(k)


def lamp(k,z):
    k.lathe(B,[(.145,z-.46),(.145,z+.25),(.084,z+.37),(.055,z+2.6),(.106,z+2.68),
               (.085,z+2.74),(.186,z+2.84)],n=10)
    k.lathe('glass-window',[(.133,z+2.78),(.235,z+3.31)],n=4)
    k.lathe(B,[(.145,z+3.26),(.292,z+3.3),(.287,z+3.37),(.068,z+3.5),(0,z+3.67)],n=4)
    for a in range(45,360,90):
        with k.at(yaw=a): k.tube(B,[(.141,0,z+2.81),(.242,0,z+3.3)],.018,n=4,caps=False)


def churchyard(k):
    # The south wall is higher at its eastern end as Duncannon Street drops.
    path=[(9.69,-26.8),(15.36,-26.8),(15.36,26.57),(-14.98,26.57),(-14.98,23.6)]
    k.sweep('stone-granite',path,[(-.32,BASE),(.32,BASE),(.32,1.04),(-.32,1.04)],closed=False)
    if k.lod==2:
        k.prism('glass-curtain',[(-22.89+3.65*x,-3.84+4.78*y) for x,y in circle(1,12)],(BASE,6.08))
        box(k,P,-14.95,3.54,.58,41.61,BASE,1.41)
        for y in (-14.48,21.57): box(k,P,-13.71,y,2.79,3.33,BASE,1.21)
        return
    box(k,'paving',13.85,3.46,2.93,41.86,BASE,1.09)
    for y in (-14.38,21.57):
        with k.at(12.55,y,yaw=90):
            k.steps(P,2.96,4,z=FLOOR,rise=.167,going=.31)
    k.moulding(P,path, .78,.31,.47,'coping',closed=False)
    k.railing(B,path,1.04,1.68,spacing=.154,bar=.023)
    for y in (-14.48,21.57):
        with k.at(-12.55,y,yaw=-90):
            k.steps(P,3.36,8,z=1.64,rise=.154,going=.3)
    box(k,'stone-granite',-15,3.5,.384,32.32,BASE,.815)
    box(k,P,-15,3.5,.473,32.32,.737,.879,skip='')
    k.railing(B,[(-15,-12.66),(-15,19.66)],.878,1.39,spacing=.16)
    for y in (-14.48,21.57):
        for sign in SIDES:
            yy=y+sign*1.53
            if not k.lod:
                for t in np.linspace(.06,.94,15):
                    z=.67+t*.99
                    box(k,B,-14.966+2.086*t,yy,.025,.025,z-.14,z+1.21,skip="")
            k.tube(B,[(-14.966,yy,.56),(-14.966,yy,1.88),(-12.88,yy,2.866),(-12.88,yy,1.56)],.046,n=5)
    with k.at(-15.34,26.51): lamp(k,.67)
    if not k.lod:
        for y in (-11.5,-7.4,1.4,6.9):
            with k.at(-15.11,y,yaw=-90):
                box(k,B,0,0,2.11,.098,1.064,2.022,skip='')
                for dx,c in enumerate(('#8e203b','#e9d9b9','#447780')):
                    with k.tint(c): k.plate('paint',rect(.612,.843,(dx-1)*.673,1.12),y=-.065)
        for y in (-13.76,21.23):
            with k.at(-14.66,y): lamp(k,.56)
        for x in SIDES:
            with k.at(x*5.22,-24.85): lamp(k,FLOOR)
        for z in (-.27,.11,.68):
            k.moulding('stone-granite',path,z,.149,.429,'string',closed=False)
    for y in (-18.91,18.91):
        box(k,B,15.73,y,.057,3.6,1.19,2.31,skip='')
        with k.tint('#92283b'): box(k,'paint',15.78,y,.057,3.53,1.25,2.27,skip='')
        if not k.lod:
            with k.at(15.827,y,yaw=90), k.shade(.93):
                k.text(P,'St Martin-in-the-Fields',0,1.868,.165)
                k.text(P,'Cafe in the Crypt' if y<0 else 'Concerts',0,1.454,.21)
                k.plate(P,rect(3.01,.025,0,1.753))
    # The glass entrance to the crypt. The straight middle joins elliptical
    # ends, beneath thin steel rings.
    with k.at(-22.89,-3.84):
        ring=circle(1,k.pick(32,16,8))
        shape=[(x*3.66,y*4.78) for x,y in ring]
        k.prism('glass-curtain',shape,(BASE,5.86),angle=60)
        k.prism(L,[(x*1.02,y*1.02) for x,y in shape],(5.77,6.02),skip='',angle=60)
        k.loft('steel',[[(x*r,y*r,h) for x,y in shape] for r,h in ((.96,5.97),(.69,6.51),(.38,6.57))])
        if not k.lod:
            for x,y in shape: k.tube('steel',[(x,y,.19),(x,y,5.82)],.068,n=5,caps=False)
            for h in (1.01,4.74,5.48):
                k.sweep('steel',shape,[(-.035,0),(.074,0),(.074,.09),(-.035,.09)],h)
            with k.at(y=-4.89):
                box(k,B,0,.25,2.54,.58,.35,3.79)
                for x in SIDES: k.plate('glass-shop',rect(1.04,2.98,x*.583,.56),y=-.06)


def illuminate(k):
    for x in (-8.7,-5.22,-1.74,1.74,5.22,8.7):
        k.flood(x,-25.44,1.86,(x,-23.94,8.66),2160,5100)
        k.flood(x,-20.26,11.91,(x,-17.7,3.58),2020,5600)
    for x in (-6,0,6):
        k.flood(x,-25.78,5.14,(x,-24.77,1.64),2510,860)
        k.flood(x,-30.41,1.46,(x,-24.8,13.96),3180,4980)
    for y in (-12,-2,8,18):
        for s in SIDES:
            k.flood(s*15.84,y,1.35,(s*12.55,y,8.77),3050,3570)
    for x in (-7,0,7):
        k.flood(x,28.86,1.56,(x,24.56,9.74),3150,7700)
    with k.at(y=-13.37):
        for a in FACES:
            with k.at(yaw=a):
                for x in (-2.39,2.39): k.flood(x,-7.76,17.33,(x,-4.18,23),3450,5180)
                k.flood(0,-7.15,23.71,(0,-3.84,29.32),3130,4700)
                k.flood(0,-4.29,33.37,(0,-2,40.13),3120,2570)


def build(k):
    with k.at(y=-.16,yaw=-88.08):
        with k.label('nave and portico'): nave(k)
        with k.label('tower'), k.at(y=-13.37): belfry(k)
        with k.label('yard'): churchyard(k)
        if not k.lod: illuminate(k)


export(site,build,'Gibbs church, four moving clocks, churchyard railings and glass crypt pavilion.')
