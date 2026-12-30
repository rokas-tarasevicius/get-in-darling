"""Downloads the sources: OFL fonts from github.com/google/fonts and CC0 models from polyhaven.com. About 65 MB.

  python3 -I tools/assets/print/fetch.py --fonts <empty dir> --models <empty dir>

Each family and each model gets its own folder. Nothing that is downloaded is ever run.
"""
import argparse
import json
import os
import subprocess
import sys
from urllib.parse import quote

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fonts import WEB  # noqa: E402
from kit import FACES  # noqa: E402

FONT_BASE = 'https://raw.githubusercontent.com/google/fonts/main/ofl'
MODEL_BASE = 'https://dl.polyhaven.org/'
MODELS = ['studio_small_09', 'marble_bust_01', 'food_lime_01', 'lemon', 'boombox', 'vintage_pocket_watch', 'rubber_duck_toy', 'horse_statue_01', 'lion_head', 'dutch_ship_large_01', 'concrete_cat_statue']


def curl(url, path=None):
    out = subprocess.run(['curl', '-sfgL', '--retry', '3', '-A', 'Mozilla/5.0', *(['-o', path] if path else []), url], stdout=subprocess.PIPE)
    if out.returncode:
        sys.exit(f'could not fetch {url}')
    return out.stdout


def fonts(into):
    files = {(folder, name) for _, _, _, folder, name, _, _ in WEB} | {(folder, name) for folder, name, _ in FACES.values()}
    for folder, name in sorted(files):
        os.makedirs(os.path.join(into, folder), exist_ok=True)
        for f in (name, 'OFL.txt'):
            path = os.path.join(into, folder, f)
            if not os.path.exists(path):
                curl(f'{FONT_BASE}/{folder}/{quote(f)}', path)
    print(f'{len(files)} fonts')


def models(into, size='1k'):
    total = 0
    for name in MODELS:
        listing = json.loads(curl(f'https://api.polyhaven.com/files/{name}'))
        if 'gltf' in listing:
            main = listing['gltf'][size]['gltf']
            files = [(os.path.basename(main['url']), main)] + list(main.get('include', {}).items())
        else:
            main = listing['hdri'][size]['hdr']
            files = [(os.path.basename(main['url']), main)]
        for rel, f in files:
            # File names come from the network: keep them inside the folder.
            path = os.path.normpath(os.path.join(into, name, rel))
            if not path.startswith(os.path.join(os.path.normpath(into), name) + os.sep) or not f['url'].startswith(MODEL_BASE):
                sys.exit(f'refusing {rel} from {f["url"]}')
            os.makedirs(os.path.dirname(path), exist_ok=True)
            if not os.path.exists(path):
                curl(f['url'], path)
            total += f['size']
    print(f'{len(MODELS)} models, {total / 1e6:.1f} MB')


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--fonts')
    ap.add_argument('--models')
    a = ap.parse_args()
    if a.fonts:
        fonts(a.fonts)
    if a.models:
        models(a.models)
