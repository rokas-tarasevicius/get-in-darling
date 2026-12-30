"""Blender -b -P tools/assets/vehicles/sculpt/study.py -- [level]
Writes the uncut limit surface and the cage wires to data/work/sculpt for dev/strips.html."""
import sys
from pathlib import Path
here = Path(__file__).resolve().parent
sys.path[:0] = [str(here), str(here.parent)]
import numpy as np
from cage import Cage
from surface import subdivide
from geometry import Model

out = here.parents[3] / 'data/work/sculpt'
out.mkdir(parents=True, exist_ok=True)
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
level = int(args[0]) if args else 3

cage = Cage()
verts, faces, tags = cage.full()
p, n, q = subdivide(verts, faces, level)
print('cage', len(verts), 'verts', len(faces), 'quads; limit', len(q), 'quads')
print('extent', p.min(0).round(3), p.max(0).round(3), 'size', np.ptp(p, axis=0).round(3))
g = Model(0)
tri = np.vstack([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
g.mesh('Paint', p, tri, n)
g.save(out / 'body.glb')
w = Model(0)
edges = {tuple(sorted((f[i], f[(i + 1) % 4]))) for f in faces for i in range(4)}
for a, b in edges:
    w.tube('Hire', [verts[a], verts[b]], .0022, 3)
w.save(out / 'cage.glb')
