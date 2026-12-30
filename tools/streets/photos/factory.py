"""Resume street surveys at stretch boundaries. One worker at a time."""
import argparse
from collections import Counter
import fcntl
import json
import os
from pathlib import Path
import time

from zone import worker, write


def read(path):
    return json.loads(path.read_bytes())


def run(root, only=None, retry=False):
    out = root/'photos'
    with (out/'queue.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        survey(root, out, only, retry)


def survey(root, out, only, retry):
    maps, reports = out/'survey/maps',out/'survey'
    maps.mkdir(parents=True,exist_ok=True)
    plan = read(out/'streets.json')
    tasks = plan['queue']
    if only:
        tasks = [t for t in tasks if t['name'] == only]
        if not tasks:
            raise SystemExit('No matching street')
    good = dict.fromkeys(read(out/'good.json') if (out/'good.json').exists() else [])
    errors, counts = {}, Counter()
    flags = {row['key']:row for row in read(out/'outlines.json')['items']} if (out/'outlines.json').exists() else {}
    def save():
        write(out/'good.json',list(good))
        write(reports/'failures.json',errors)
        write(out/'outlines.json',dict(v=1,items=list(flags.values())))
    missing_files = ('meta.json','flat.jpg','grid.jpg','street.jpg','ground.jpg')

    for i,item in enumerate(tasks):
        name, edge = item['name'], str(item['edge'])
        path = maps/(edge+'.json')
        if not path.exists() and worker(root,'streets.py','map',path,name,edge):
            errors[edge] = dict(name=name,reasons=['map failed'])
            write(reports/'failures.json',errors)
            continue
        plan = read(path)
        if not plan['parts']:
            errors[edge] = dict(name=name,reasons=['no visible front on this axis'])
        for n in range(plan['parts']):
            ref = f'{edge}-{n}'
            result = reports/(ref+'.json')
            old = read(result) if result.exists() else None
            incomplete = old and any(not (out/k/file).is_file()
                                     for k,v in old['outcomes'].items() if v != 'map changed'
                                     for file in missing_files)
            if not old or incomplete or (retry and not old['accepted']):
                print(f'Street {i+1}/{len(tasks)}: {name}, part {n+1}/{plan["parts"]}',flush=True)
                for attempt in range(2):
                    rc = worker(root,'streets.py','work',path,n)
                    if not rc:
                        break
                    time.sleep(5)
                if rc:
                    errors[ref] = dict(name=name,reasons=['worker failed'],code=rc)
                    write(reports/'failures.json',errors)
                    continue
            row = read(result)
            counts['stretches'] += 1
            counts['accepted'] += int(row['accepted'])
            failed = {}
            for k, reason in row['outcomes'].items():
                file = out/k/'meta.json'
                meta = read(file) if file.is_file() else {}
                if meta.get('quality') == 'good':
                    good[k] = None
                else:
                    good.pop(k,None)
                    failed[k] = 'missing output' if reason == 'good' else reason
                if (meta.get('survey',{}).get('wallAgreement') and abs(meta.get('setback') or 0) >= 1
                        and meta.get('quality') == 'good'):
                    flags[k] = dict(key=k,tile=meta['tile'],building=meta['building'],edges=meta['edges'],
                                    kind='wall',setback=meta['setback'],sure=meta['sure'],apply=False)
            if failed or not row['accepted']:
                errors[ref] = dict(name=name,reasons=row['reasons'],fronts=failed)
            counts['fronts'] += len(row['outcomes'])
            counts['good'] = len(good)
            if not old or incomplete or retry:
                save()
            write(out/'progress.json',dict(stage='survey',street=name,through=i+1,total=len(tasks),
                                          counts=counts,finished=False))
    save()
    write(out/'progress.json',dict(stage='survey',through=len(tasks),total=len(tasks),only=only,
                                  counts=counts,finished=not only,subsetFinished=bool(only)))
    print('Survey complete', dict(counts), len(errors), 'reports with gaps', flush=True)


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('root', type=Path)
    p.add_argument('--only')
    p.add_argument('--retry',action='store_true')
    cfg = p.parse_args()
    os.environ['STREETS'] = str(cfg.root.resolve())
    run(cfg.root.resolve(),cfg.only,cfg.retry)
