"""From repo root: python3 -B tools/assets/vehicles/build.py [cab|traffic|model ...]"""
from pathlib import Path
import subprocess
import sys
from geometry import Model
from cab import cab

def build(names):
    models = {'cab':cab}
    if names!=['cab']:
        from fleet import fleet
        models.update(fleet)
    scratch = Path('/tmp/bl-cars')
    scratch.mkdir(exist_ok=True)
    Path('public/models/vehicles').mkdir(exist_ok=True,parents=True)
    for name,draw in models.items():
        if names and name not in names and not ('traffic' in names and name!='cab'):
            continue
        targets=[]
        for level in range(3):
            model=Model(level)
            draw(model)
            path=scratch/f'{name}-{level}.glb'
            model.save(path)
            targets.append(path)
        subprocess.run(['node',Path(__file__).with_name('pack.mjs'),*targets],check=True)

if __name__=='__main__':
    build(sys.argv[1:])
