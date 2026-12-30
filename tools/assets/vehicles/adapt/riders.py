"""A rider on the saddle, with feet on the platforms and hands on the grips."""
from functools import partial
import numpy as np
from fleet import bike
from fittings import lettering
from occupants import person

class Frame:
    """Catch the crank arms and treadles as the shared frame is built.
    The legs below and the renderer use the same 133 mm crank throw."""
    def __init__(self,g): self.g=g
    def __getattr__(self,key): return getattr(self.g,key)
    def tube(self,m,p,*args):
        crank = len(p)==2 and abs(p[0][0])==.026 and p[0][1]==.316
        if crank: self.g.node('Crank',(0,.316,.076))
        self.g.tube(m,p,*args)
        if crank: self.g.node()
    def box(self,m,p,*args):
        pedal = abs(p[0])==.144 and p[2]==.076
        if pedal: self.g.node('FootR' if p[0]>0 else 'FootL',p)
        self.g.box(m,p,*args)
        if pedal: self.g.node()

def build(g,kind):
    motor = kind=='moped'
    hire = kind=='ebike'
    bike(Frame(g),kind)
    close = g.lod == 0
    n = [12,8,5][g.lod]
    head = (0,1.527,.025) if motor else (0,1.675,-.138 if hire else -.226)
    x,y,z=head
    coat = 'Jacket' if motor else 'Ochre' if hire else 'Wine'
    def box(m,p,size,r):
        g.box(m,p,size,r if close else 0.,n=2,bevel=0)
    def profile(m,rows):
        angles = np.arange(n)*np.pi*2/n
        g.grid(m,[[(a+w*np.cos(t),b,c-d*np.sin(t)) for t in angles] for a,b,c,w,d in rows],True,True)
    # A fitted jacket that leans from the saddle towards the handlebars.
    g.node('Rider')
    hipY = .898 if motor else 1.043
    profile('RimDark',[(0,hipY-.08,.15,.123,.105),(0,hipY+.03,.151,.19,.137),(0,hipY+.116,.141,.163,.123)])
    profile(coat,[(0,hipY+.012,.135,.192,.159),(0,hipY+.11,.077,.169,.139),
                  (0,y-.275,z+.081,.226,.139),(0,y-.211,z+.056,.199,.112),(0,y-.163,z+.037,.091,.083)])
    person(g,head,skin='Umber' if motor else 'Skin',detailed=close,head_only=True)
    # A collar, cuffs and a reflective zip break up the coat.
    if close:
        profile(coat,[(0,y-.226,z+.055,.104,.099),(0,y-.146,z+.036,.094,.084)])
        g.tube('Trim',[(0,y-.193,z-.04),(0,y-.278,z-.062),(0,hipY+.15,-.061)],.006,5)
        if not motor:
            g.tube('Wine', [(-.028,y-.06,z-.096),(0,y-.061,z-.104),(.026,y-.06,z-.096)],.004,5)
            for s in (-1,1):
                g.tube('Hair',[(s*.018,y-.004,z-.105),(s*.045,y-.004,z-.09)],.006,6)
    if motor or not hire:
        helmet='Gloss' if motor else 'WhitePaint'
        brim=y-.079 if motor else y+.021
        profile(helmet,[(0,brim,z+.018,.122,.141),(0,y+.074,z,.125,.148),
                        (0,y+.138,z,.089,.1),(0,y+.162,z,.035,.042)])
        if motor:
            box('Tint',(0,y-.009,z-.115),(.223,.127,.079),.039)
            box('Plastic',(0,y-.096,z-.074),(.216,.074,.134),.036)
            if close: box('Satin',(0,y+.021,z+.159),(.139,.023,.012),.009)
        elif close:
            for s in [-1,1]:
                g.tube('Trim',[(s*.056,y+.151,z+.058),(s*.075,y+.126,z-.07),(s*.078,y+.086,z-.118)],.012,6)
    elif g.lod<2:
        profile('Hair',[(0,y-.116,z+.072,.099,.07),(0,y+.037,z+.057,.106,.086),(0,y+.111,z+.033,.074,.076)])
    if motor and close:
        for yy in (.989,1.057):
            g.tube('Fluor',[(-.184,yy,.17),(0,yy,.29),(.184,yy,.17)],.026,6)
    for s,side in [(-1,'L'),(1,'R')]:
        shoulder=(s*.179,y-.251,z+.089)
        elbow=(s*.245,1.153 if motor else 1.226,-.049 if motor else -.151)
        wrist=(s*.27,1.1,-.268)
        g.tube(coat,[shoulder,elbow,wrist],.057,n)
        if close:
            profile(coat,[(s*.183,y-.285,z+.082,.066,.072),(s*.183,y-.241,z+.082,.063,.071),
                          (s*.17,y-.204,z+.071,.045,.047)])
            box('Trim',(s*.273,1.112,-.258),(.109,.066,.088),.027)
        g.tube('Trim' if motor else 'Skin',[wrist,(s*.274,1.083,-.352)],.043,n)
        if motor:
            hip=(s*.121,hipY,.166)
            knee=(s*.216,.651,-.185)
            ankle=(s*.189,.454,.023)
        else:
            hip=(s*.144,hipY,.139)
            ankle=(s*.144,.416+.133*s,.122)
            d=np.subtract(ankle,hip)
            offset=np.sqrt(.436**2-np.dot(d,d)*.25)/np.linalg.norm(d)
            knee=(np.add(ankle,hip)*.5+np.array([0,-d[2],d[1]])*offset).tolist()
            g.node('Thigh'+side,hip)
        g.tube('Legs',[hip,tuple(np.add(hip,knee)*.5),knee],.082,n)
        if not motor: g.node('Shin'+side,knee)
        g.tube('Legs',[knee,ankle],.063,n)
        if close:
            a,b,c=knee
            profile('Legs',[(a,b-.066,c,.044,.051),(a,b,c,.083,.085),(a,b+.062,c,.053,.061)])
        if not motor: g.node('Foot'+side)
        a,b,c=ankle
        box('Leather',(a,b-.017,c-.054),(.114,.109,.239),.043)
        box('Satin' if motor else 'White',(a,b-.067,c-.054),(.12,.023,.249),.011)
        g.node('Rider')
    g.node()
    if motor and close:
        lettering(g,'Black','LQ24',0,.543,.846,.052)
        lettering(g,'Black','DXB',0,.475,.846,.052)
        for k in (-1,1):
            box('RedLens',(k*.213,.852,.981),(.103,.034,.012),.009)

fleet = {kind:partial(build,kind=kind) for kind in ('moped','cycle','ebike')}
