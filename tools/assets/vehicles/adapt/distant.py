"""Distance models. Preserve tyre profiles and glazing even when the body occupies 50 pixels."""
import numpy as np
from mesh import Mesh, read_glb, scratch
from fleet import car, cars, truck, van
from fittings import wheel

cars.update(
    ev=(3.89, .876, 1.51, .972, .316, 1.265, -.51, 1.18, 1.794, 5),
    crossover=(4.30, .91, 1.593, 1.01, .339, 1.31, -.556, 1.34, 2.025, 6),
    offroad=(4.35, .921, 1.668, 1.04, .352, 1.34, -.58, 1.48, 2.038, 6))
road = set(cars) | {'van','luton','ambulance','fire','lorry','bin-lorry'}

def outline(g, name):
    draw = car if name in cars else van if name in ('van', 'luton', 'ambulance') else truck
    draw(g, name)

def middle(g, name):
    """Decimate the finished close model. Keep lamps as part of the surface,
    including the thin indicator inserts. Give rolling wheels a continuous profile."""
    parts, doc, *_ = read_glb(scratch / 'raw' / (name+'-0.glb'))
    pivots = {d['name']: tuple(d['translation']) for d in doc['nodes']}
    drawn = set()
    for q in parts:
        part, mat = q['node'], q['mat']
        if part.startswith('Wheel'):
            if part not in drawn:
                drawn.add(part)
                x, y, z = pivots[part]
                wheel(g, np.sign(x), abs(x), y, z, y, .275 if y>.42 else .215, part[5:], 5)
            continue
        if part in ('PlateFront','PlateRear') and mat in ('Black', 'Ink'): continue
        surface = Mesh(q['p'], q['n'], q['f'])
        if mat=='Plastic' and name=='compact':
            surface=surface.only(~surface.pieces(lambda a,b: max(b-a)<.13))
        k = 1.
        if mat == "Paint": k = 1.85
        if mat == "Plastic" and name == "compact": k = .15
        if mat in ('Glass','Privacy','Tint'): k = 1.8
        if mat in ('Cabin','Seat','Headlining','Jacket','Skin','Hair'): k = .45
        if part.startswith(('Indicator','Head','Tail','Brake','Siren')): k = 4.
        g.put(part, mat, surface, keep=k, pivot=pivots[part])
