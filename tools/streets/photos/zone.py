"""Run bounded chunks, one after another, and resume by metadata."""
import argparse
from collections import Counter
import fcntl
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time


def write(path, value):
    tmp = path.with_suffix('.tmp')
    tmp.write_text(json.dumps(value, separators=(',',':')))
    tmp.replace(path)


def worker(root, script, *args):
    env = dict(os.environ, OPENBLAS_NUM_THREADS='1', MKL_NUM_THREADS='1', OMP_NUM_THREADS='1',
               NUMEXPR_NUM_THREADS='1', PYTHONDONTWRITEBYTECODE='1')
    cmd = [env['BL_HEAVY'], 'nice', '-n', '10', sys.executable, '-u', str(Path(__file__).with_name(script)),
           str(root), *map(str,args)]
    # A worker never outlives its slot, including on restart or error.
    while True:
        while shutil.disk_usage(root).free < 27 * 1024**3:
            print('Waiting for disk space',flush=True)
            time.sleep(300)
        status = subprocess.run(cmd,env=env).returncode
        if status != 75:
            return status
        time.sleep(240)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('root',type=Path)
    p.add_argument('--batch',type=int,default=384)
    p.add_argument('--only-soho',action='store_true')
    cfg = p.parse_args()
    out = cfg.root/'photos'
    lock = (out/'queue.lock').open('a')
    fcntl.flock(lock,fcntl.LOCK_EX | fcntl.LOCK_NB)
    # A list of keys is small enough to keep between workers.
    rows = [(r['key'],r['priority']) for r in json.loads((out/'fronts.json').read_bytes())]
    state = out/'progress.json'
    flags, counts, errors = [],Counter(),[]
    write(state,dict(stage='starting',total=len(rows),finished=False))
    # In Soho, visit the incomplete street-facing fronts first. Keep adjacent
    # candidates together so they can share the downloaded panoramas.
    gaps = out/'soho-retry.json'
    if gaps.exists():
        targets = json.loads(gaps.read_bytes())
        for i in range(0,len(targets),cfg.batch):
            block = targets[i:i+cfg.batch]
            pending = []
            for key in block:
                file = out/key/'meta.json'
                if not file.exists() or json.loads(file.read_bytes()).get('processed') != 'multi':
                    pending.append(key)
            if pending:
                write(out/'retry-block.json',pending)
                print('Checking Soho gaps',i,len(targets),flush=True)
                write(state,dict(stage='Soho gaps',through=i,total=len(targets),finished=False))
                if worker(cfg.root,'run.py','--mode','multi','--key-list',out/'retry-block.json'):
                    print('Will retry these keys in the main queue',flush=True)
                time.sleep(3)
        if targets:
            (out/'retry-block.json').unlink(missing_ok=True)
            worker(cfg.root,'report.py','--diagnose','--proof')
    for priority in ([1] if cfg.only_soho else [1,2,3,4]):
        indices = [i for i,(_,k) in enumerate(rows) if k == priority]
        if not indices:
            continue
        for start in range(indices[0],indices[-1]+1,cfg.batch):
            end = min(start+cfg.batch, indices[-1]+1)
            print('Priority',priority,'fronts',start,end,flush=True)
            outstanding = []
            for key,_ in rows[start:end]:
                file = out/key/'meta.json'
                old = json.loads(file.read_bytes()) if file.exists() else {}
                if old.get('processed') != 'multi' or old.get('gap') == 'download failed':
                    outstanding.append(key)
            if outstanding:
                for attempt in range(3):
                    code = worker(cfg.root,'run.py','--mode','multi','--priority',priority,
                                  '--start',start,'--count',end-start)
                    if not code:
                        break
                    time.sleep(20 * (attempt+1))
                if code:
                    # Split the remainder so a single bad source never prevents
                    # its neighbours being processed on an unattended run.
                    for small in range(start,end,8):
                        rc = worker(cfg.root,'run.py','--mode','multi','--priority',priority,
                                    '--start',small,'--count',min(8,end-small))
                        if rc:
                            errors.append([small,min(small+8,end),rc])
            for key,_ in rows[start:end]:
                file = out/key/'meta.json'
                if not file.is_file():
                    counts['missing'] += 1
                    continue
                m = json.loads(file.read_bytes())
                counts['published'] += 1
                if m.get('processed') != 'multi' or m.get('gap') == 'download failed':
                    counts['retry'] += 1
                if m.get('drivable'):
                    counts['road'] += 1
                    counts['above80'] += int(m['coverage'] > .8)
                    counts['legible'] += int(m.get('groundReadable',False))
                if m.get('outlineWarning') is not None:
                    flags.append(dict(key=key, tile=m['tile'],building=m['building'],edges=m['edges'],
                                      kind='wall',setback=m['outlineWarning'],sure=m['sure'],apply=False))
            write(out/'outlines.json',dict(v=1,items=flags))
            write(state,dict(priority=priority,through=end,total=len(rows),finished=False,counts=counts,errors=errors))
            # Let other jobs run between chunks.
            time.sleep(3)
        if priority == 1:
            if worker(cfg.root,'report.py','--proof','--diagnose'):
                errors.append('Soho survey failed')
    finished = not errors and not counts['missing'] and not counts['retry']
    write(state,dict(finished=finished,counts=counts,errors=errors))
    return not finished


if __name__ == '__main__':
    sys.exit(main())
