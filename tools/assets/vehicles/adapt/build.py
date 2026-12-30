"""From the repo root: python3 -B tools/assets/vehicles/adapt/build.py [--draft] [--level N] [model ...]
A draft skips the baked shade, which is most of the work."""
from pathlib import Path
import subprocess
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from mesh import Kit, scratch  # noqa: E402
from recipes import fleet  # noqa: E402
from occupants import driver
import distant
import os

BUDGET = (35500, 7630, 1520)
def build(names, levels=(0, 1, 2), draft=False):
    raw = scratch / 'raw'; raw.mkdir(parents=True, exist_ok=True); Path(os.environ.get('FLEET_OUT','public/models/vehicles')).mkdir(parents=True, exist_ok=True)
    for name in names or fleet:
        draw, targets = fleet[name], []
        for lod in levels:
            g = Kit(lod)
            if lod and name in distant.road:
                (distant.middle if lod == 1 else distant.outline)(g, name)
            else:
                draw(g)
                driver(g, name)
            g.reduce(getattr(draw, 'budget', BUDGET)[lod], name=f'{name}-{lod}', prune=lod > 0, normal=.031 if lod else .35, max=.06 if lod else .02)
            if not draft: g.shade(rays=[96, 64, 48][lod])
            path = raw / f'{name}-{lod}.glb'; g.save(path); targets.append(path)
        subprocess.run(['node', str(Path(__file__).resolve().parent / 'pack.mjs'), *targets], check=True)
        print('  ', *(f"{t.stem} {(Path(os.environ.get('FLEET_OUT','public/models/vehicles')) / t.name).stat().st_size // 1000} kB" for t in targets))

if __name__ == '__main__':
    a = sys.argv[1:]; level = a.pop(a.index('--level') + 1) if '--level' in a else None
    build([n for n in a if not n.startswith('--')], [int(level)] if level else (0, 1, 2), '--draft' in a)
