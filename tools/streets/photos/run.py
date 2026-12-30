"""Make a resumable batch in driving order. Only a published meta.json means done."""
import argparse
from collections import Counter
import json
from pathlib import Path
import shutil
import time

from archives import fallback
from blend import combine
from cameras import Source, World, Wall, View
from visibility import Roads, missed
from foreground import model
from render import choose, rough_front, publish

VERSION = 3


def extend_heights(root, todo):
    """Preserve the laser values, but keep verified upper storeys inside the crop."""
    index = {r['key']:r for r in todo}
    for file in [root/'tops.json', *sorted((root/'read/hand').glob('*.json'))]:
        try:
            obj = json.loads(file.read_bytes())
        except (OSError,ValueError):
            continue
        hand = 'fronts' in obj
        for row in obj.get('fronts' if hand else 'items', []):
            edges = row.get('edges')
            if not edges:
                continue
            key = f"{row.get('tile',obj.get('tile'))}/{row['building']}_{edges[0]}"
            target = index.get(key)
            if not target or target['edges'] != edges:
                continue
            for house in row.get('houses',[]):
                top = house.get('top') or 0
                sure = house.get('sure',row.get('sure',0))
                height = target['ridge'] - target['base']
                if sure >= .5 and max(height,target.get('measuredTop',0)) < top <= 320:
                    target.update(measuredTop=top, topSource='hand' if hand else 'registration')


def batch(root, mode, todo, world, source, roads):
    jobs = []
    for wall in map(Wall, todo):
        accessible = roads.can_pass(world, wall)
        ids = wall.candidates(world, mode == 'rough') if accessible or mode == 'rough' else []
        jobs.append((wall, ids, accessible))
    source.prepare(i for _, ids, _ in jobs for i in ids)
    plans = []
    for wall, ids, accessible in jobs:
        views, rejected = [], Counter()
        for image in ids:
            try:
                views.append(View(world, wall, source.meta[image]))
            except ValueError as err:
                rejected[str(err)] += 1
            except (KeyError, TypeError, IndexError):
                rejected['Missing pose or credit'] += 1
        order = choose(views, wall, mode == 'rough')
        plans.append((wall, order, accessible, rejected))
        for view in order[:1 if mode == 'rough' else 4]:
            source.load(view.id)
    for wall, views, accessible, rejected in plans:
        file = root / 'photos' / wall.f['key'] / 'meta.json'
        prev = json.loads(file.read_bytes()) if file.exists() else {}
        if not accessible and prev and mode != 'rough':
            # Keep any real observation already published for a pedestrian-only street.
            prev.update(drivable=False, unseen=True, version=VERSION,
                        processed=mode, gap='no cab sight line')
            for picture in prev['pictures']:
                picture.setdefault('balance',dict(method='none',applied=False,gainRGB=[1,1,1]))
            tmp = file.with_suffix('.tmp')
            tmp.write_text(json.dumps(prev, separators=(',',':')))
            tmp.replace(file)
            yield prev['coverage']
            continue
        before = source.failures
        images = rough_front(wall,views,source) if mode == 'rough' or not views else combine(wall,views,source)
        if accessible and not images[3] and mode != 'rough':
            for group in fallback(world, wall, source):
                images = combine(wall,group,source)
                if images[3]:
                    break
        extra = images[4]
        gap = None
        if not images[3]:
            if not accessible:
                gap = 'no cab sight line'
            elif source.failures > before:
                gap = 'download failed'
            elif views:
                gap = 'image quality or insufficient area'
            elif rejected:
                gap = rejected.most_common(1)[0][0]
            else:
                gap = missed(world,wall)
        rough_gap = prev.get('roughGap')
        if prev.get('mode') == 'rough' and prev.get('coverage', 1) < .1 and not rough_gap:
            rough_gap = missed(world,wall,rough=True)
        extra.update(version=VERSION, processed=mode, drivable=accessible, unseen=not accessible or not images[3],
                     gap=gap, roughGap=rough_gap, rejected=dict(rejected))
        if gap == 'download failed' and prev.get('pictures'):
            yield prev['coverage']
        else:
            yield publish(root, wall, images, mode)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('root', type=Path)
    p.add_argument('--mode', choices=['rough','multi'], default='rough')
    p.add_argument('--priority', type=int, nargs='+', default=[1])
    p.add_argument('--limit', type=int)
    p.add_argument('--start', type=int, default=0)
    p.add_argument('--count', type=int)
    p.add_argument('--force', action='store_true')
    p.add_argument('--key', action='append')
    p.add_argument('--key-list', type=Path)
    args = p.parse_args()
    root = args.root
    out = root / 'photos'
    todo = []
    keys = set(args.key or [])
    if args.key_list:
        keys.update(json.loads(args.key_list.read_bytes()))
        if not keys:
            return
    rows = json.loads((out / 'fronts.json').read_bytes())
    stop = args.start + args.count if args.count else len(rows)
    for f in rows[args.start:stop]:
        if f['priority'] not in args.priority or (keys and f['key'] not in keys):
            continue
        file = out / f['key'] / 'meta.json'
        if file.exists() and json.loads(file.read_bytes()).get('mode') == 'survey':
            continue
        if not args.force and file.exists():
            prev = json.loads(file.read_bytes())
            if args.mode == 'rough' or (prev.get('processed') == args.mode and prev.get('version') == VERSION
                                         and prev.get('gap') != 'download failed'):
                continue
        todo.append(f)
    del rows
    todo = todo[:args.limit]
    print('Queued', len(todo), args.mode, flush=True)
    if not todo:
        return
    extend_heights(root, todo)
    world, source = World(root), Source()
    roads = Roads(out / 'roads.json')
    if args.mode != 'rough':
        source.weights = model(root)
    start = time.monotonic()
    done = good = outages = 0
    while done < len(todo):
        if shutil.disk_usage(out).free < 27 * 1024**3:
            print('Waiting for disk space', flush=True)
            raise SystemExit(75)
        if done and done % 128 == 0:
            world.update_positions()
        try:
            for coverage in batch(root, args.mode, todo[done:done+8], world, source, roads):
                good += int(coverage > 0)
                done += 1
            outages = 0
        except ConnectionError:
            outages += 1
            if outages >= 2:
                # Let the supervisor wait for service without holding up other jobs.
                print('Image service unavailable', flush=True)
                raise SystemExit(75)
            time.sleep(10)
            continue
        print(f'{done}/{len(todo)} with pixels {good} images {source.loaded} failed {source.failures} '
              f'{time.monotonic()-start:.1f}s', flush=True)


if __name__ == '__main__':
    main()
