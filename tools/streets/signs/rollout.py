"""One restartable, bounded pass over the latest photos, in the shared survey order."""
import argparse
from pathlib import Path
import subprocess
import sys


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--limit', type=int, default=250, help='maximum OCR updates, 0 for all available')
    parser.add_argument('--panoramas', type=int, default=0, help='additional direct views where `photos` has no picture')
    parser.add_argument('--through', type=int, default=4, choices=range(5), help='last priority for direct panoramas')
    parser.add_argument('--publish', action='store_true', help='also build, attribute, validate and report the latest tiles')
    args = parser.parse_args()
    if args.limit<0 or args.panoramas<0:
        parser.error('Use non-negative counts')
    here = Path(__file__).parent
    def step(name,*params):
        subprocess.run([sys.executable, str(here/(name+'.py')), *map(str,params)], check=True)
    if (here.parent/'hand'/'lens.py').exists():
        step('aligned')
    if args.panoramas:
        step('panorama','--priority',args.through,'--limit',args.panoramas,'--missing-only')
    step('read_signs','--limit',args.limit)
    step('evidence')
    if args.publish:
        step('draw')
        step('publish')
        step('credits')
        step('check')
        step('audit')


if __name__=='__main__':
    run()
