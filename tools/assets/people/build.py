"""Sparse Rocketbox build. Run from the repo root with Python 3.10+, Blender 5.3 and ImageMagick 7."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json, os, shutil, subprocess, sys, tempfile
from urllib.parse import quote

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / 'public/models/people'
REV = '0943055db6ec570bcef9f2c8b41c9e5467c808f9'
BLENDER = os.environ.get('BLENDER','/Applications/Blender.app/Contents/MacOS/Blender')
MODELS = {
    'f': ('Female_Adult', [1,2,3,4,5,7,8,9,11,12,13,14,15,17]),
    'm': ('Male_Adult', [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,17,18,20]),
    'bf': ('Business_Female', [1,2,3,4]),
    'bm': ('Business_Male', [1,2,3,4,5,7]),
    'p': ('Female_Party',[1,2]),
    'med': ('Medical_Male',[2]),
}
def run(*args):
    subprocess.run(args,check=True)

def fetch(item):
    path=item['path']
    dest=work/path.split('/')[3]/path.split('/')[-1]
    dest.parent.mkdir(parents=True,exist_ok=True)
    if dest.exists() and dest.stat().st_size == item['size']:return
    run('curl','--retry','3','-fsSL',f'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/{REV}/{quote(path)}','-o',dest)
    assert dest.stat().st_size==item['size']

def build(code, name):
    folder = 'Adults' if name.startswith(('Male','Female')) else 'Professions'
    files = [i for i in tree if i['path'].startswith(f'Assets/Avatars/{folder}/{name}/')
             and i['path'].lower().endswith(('facial.fbx','color.tga','color_blue.tga'))]
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(fetch,files))
    base=work/name/(name+'_facial')
    run(BLENDER,'--background','--factory-startup','-noaudio','--python-exit-code','1','-P',HERE/'extract.py','--',base.with_suffix('.fbx'))
    run('node',work/'pack.mjs',base.with_suffix('.json'))
    (OUT/(code+'.glb')).write_bytes(base.with_suffix('.glb').read_bytes())

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        work=Path(tmp).resolve()
        work.mkdir(exist_ok=True)
        OUT.mkdir(parents=True,exist_ok=True)
        (work/'pack.mjs').write_bytes((HERE/'pack.mjs').read_bytes())
        if not (work/'node_modules/@gltf-transform/core').exists():
            run('npm','install','--prefix',work,'--ignore-scripts','--no-audit','--no-fund',
                '@gltf-transform/core@4.5.1','@gltf-transform/extensions@4.5.1','meshoptimizer@1.3.0')
        if not (work/'tree.json').exists():
            run('curl','-fsSL',f'https://api.github.com/repos/microsoft/Microsoft-Rocketbox/git/trees/{REV}?recursive=1','-o',work/'tree.json')
        manifest=json.loads((work/'tree.json').read_text())
        assert manifest['sha']==REV
        tree=manifest['tree']
        for family,(prefix,numbers) in MODELS.items():
            for n in numbers:
                code=f'{family}{n}'
                if len(sys.argv)==1 or code in sys.argv[1:]:
                    name=f'{prefix}_{n:02d}'
                    build(code,name)
                    shutil.rmtree(work/name)
        assert sum(p.stat().st_size for p in OUT.glob('*.glb')) < 60_000_000
