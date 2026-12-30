"""Low-poly clothed occupants. Positive X is the UK driver's side. All dimensions in metres."""
import numpy as np


# Centre of head, measured inside the right-hand front window.
drivers = {
    'hatch': (.365, 1.18, .06), 'ev': (.36, 1.22, .055), 'saloon': (.385, 1.15, -.06),
    'compact': (.35, 1.215, .065), 'estate': (.37, 1.225, -.218), 'crossover': (.39, 1.27, -.07),
    'suv': (.4, 1.29, -.095), 'offroad': (.395, 1.31, -.09), 'police': (.42, 1.36, -.16),
    'van': (.54, 1.72, -.92), 'luton': (.49, 1.665, -1.61), 'ambulance': (.49, 1.665, -1.29),
    'fire': (.72, 2.37, -2.79), 'lorry': (.67, 2.36, -3.87), 'bin-lorry': (.67, 2.36, -3.67),
    'taxi-old': (.405, 1.395, -.425), 'taxi': (.415, 1.435, -.435),
}

def person(g, pos, coat='Jacket', skin='Skin', hair='Hair', driving=False, detailed=False, head_only=False):
    """Profile rings give the head a chin, brow and crown even through smoked glass."""
    x, y, z = pos
    n = 10 if detailed else 6
    def rings(m, profile):
        t = np.arange(n) * 2 * np.pi/n
        g.grid(m, [[(x + w*np.cos(a), y+h, z+d-l*np.sin(a)) for a in t] for h,w,l,d in profile], True, True)
    if not head_only: rings(coat, [(-.6,.16,.115,.02),(-.315,.213,.137,.014),(-.213,.195,.104,.017),(-.151,.09,.068,.02)])
    if detailed:
        rings(skin,[(-.18,.06,.055,.009),(-.08,.052,.057,.002)])
        rings(skin,[(-.122,.045,.059,-.038),(-.076,.079,.093,-.014),(-.018,.086,.1,-.003),(.035,.083,.105,.002),(.088,.071,.078,.01)])
        rings(hair,[(.04,.088,.104,.01),(.088,.08,.096,.012),(.119,.056,.071,.014),(.13,.022,.03,.014)])
        # Short hair wraps round the back of the ears.
        g.grid(hair, [[(x+w*np.cos(a),y+h,z+.016-l*np.sin(a)) for a in np.linspace(-np.pi-.2,.2,8)]
                      for h,w,l in [(-.086,.074,.077),(-.015,.09,.097),(.054,.089,.103)]])
        g.tube(skin,[(x,y+.019,z-.092),(x,y-.028,z-.117)],.017,5)
        for s in (-1,1):
            g.tube(skin,[(x+s*.085,y-.039,z+.005),(x+s*.085,y-.002,z)],.017,5)
            g.tube(hair,[(x+s*.02,y+.012,z-.104),(x+s*.059,y+.014,z-.081)],.005,4)
    else:
        rings(skin,[(-.145,.063,.08,-.01),(.055,.09,.108,0)])
        rings(hair,[(.026,.093,.112,.005),(.113,.065,.075,.008)])
    if head_only: return
    for s in (-1,1):
        shoulder = (x+s*.179,y-.262,z+.014)
        elbow = (x+s*.231,y-.453,z-.142)
        wrist = (x+s*.148,y-.294,z-.425)
        if driving:
            g.tube(coat,[shoulder,elbow,wrist],.055,n)
            g.tube(skin,[wrist,(x+s*.144,y-.271,z-.478)],.04,n)
        else: g.tube(coat,[shoulder,elbow],.055,5)

def driver(g, name):
    if name not in drivers or g.lod == 2: return
    p = drivers[name]
    g.node('Driver',p)
    person(g, p, 'Navy' if name in ('police','fire') else 'Jacket', driving=True, detailed=g.lod == 0)
    g.node()
