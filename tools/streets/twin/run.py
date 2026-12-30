"""One local survey, resumable at individual images and verdicts."""
import argparse
import datetime as dt
import hashlib
import json
import subprocess
from statistics import mean

from board import begin, board
from judge import HERE, ROOT, judge
from photos import prepare


def order(rows):
    # Stay inside the warm tiles for nearby observations.
    todo = list(rows)
    x, z = -320, -950
    while todo:
        p = min(todo, key=lambda p: (p['x']-x)**2 + (p['z']-z)**2)
        todo.remove(p)
        x, z = p['x'], p['z']
        yield p


def review(rows, folder):
    try:
        judge(rows, folder)
    except (ValueError, KeyError, TypeError, subprocess.TimeoutExpired):
        # Bad model output cannot silently shift the attribution by one row.
        if len(rows) == 1:
            raise
        middle = len(rows)//2
        review(rows[:middle], folder)
        review(rows[middle:], folder)


def revision():
    rev = subprocess.check_output(['git', 'rev-parse', '--short', 'HEAD'], text=True).strip()
    changes = subprocess.check_output(['git', 'status', '--porcelain', '--', 'src', 'public', 'tools/streets/twin'])
    if changes:
        # Avoid recycling a clean result while previewing a local generator change.
        rev += '-work-' + dt.datetime.now(dt.UTC).strftime('%Y%m%dT%H%M%S')
    return rev


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('area', nargs='?', default='all', help='all, soho, story, famous, zone or one key')
    parser.add_argument('--board-only', action='store_true', help='refresh the page without a browser or judge')
    parser.add_argument('--capture-only', action='store_true', help='stop before sending paired images to the judge')
    parser.add_argument('--fresh', action='store_true', help='repeat even an unchanged revision')
    args = parser.parse_args()
    all_rows = json.loads((HERE / 'places.json').read_text())
    rows = [p for p in all_rows if args.area in ('all', p['group'], p['key'])]
    if not rows:
        parser.error('Unknown area or key')
    ROOT.mkdir(parents=True, exist_ok=True)
    if not args.board_only:
        rev = revision()
        signature = hashlib.sha256()
        for name in ('places.json', 'views.json', 'camera.ts', 'judge.py', 'photos.py'):
            signature.update((HERE/name).read_bytes())
        run = rev+'-'+signature.hexdigest()[:8]
        if args.fresh:
            run += dt.datetime.now(dt.UTC).strftime('-%Y%m%dT%H%M%S')
        folder = ROOT / 'runs' / run
        begin(folder, rev, all_rows)
        # A late download failure must not suppress any other available pair.
        ready = [p for p in prepare(rows) if p]
        if ready:
            subprocess.run(['node', HERE/'capture.mjs', folder, *(p['key'] for p in order(ready))], check=True)
        if args.capture_only:
            print(f'{len(ready)}/{len(rows)} captured')
        else:
            pending = [p for p in ready if not (folder/p['key']/'score.json').exists()]
            for start in range(0, len(pending), 5):
                review(pending[start:start+5], folder)
                board(all_rows)
        if len(ready) != len(rows):
            raise SystemExit('Some photographs are unavailable. Check MAPILLARY_KEY_FILE and retry.')
    scored = [r for r in board(all_rows) if args.area in ('all', r['group'], r['key'])]
    if scored:
        print(f'{args.area} · {len(scored)}/{len(rows)} scored · mean {mean(r["score"] for r in scored):.1f}/100')
    print('Board written to index.html in the twin folder.')


if __name__ == '__main__':
    main()
