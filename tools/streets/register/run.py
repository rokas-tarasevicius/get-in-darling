"""Sequential, resumable Zone 1 survey. One step at a time."""
import argparse
import fcntl
import os
import json
from pathlib import Path
import subprocess
import sys
import time

from survey import ROOT, WORK, fetch, index, read, write

HERE = Path(__file__).parent


def used(priority, selected_only=False):
    """Top up with ordinary lenses and photos selected after the first pass."""
    started = time.time_ns()
    wanted = set()
    shots = set()
    for f in read(ROOT/'photos/fronts.json'):
        # The photo queue may still have been choosing views on the last
        # visit. Include any newly selected sequences in previous areas.
        if f['priority'] > priority:
            continue
        path = ROOT/'photos'/f['key']/'meta.json'
        if path.exists():
            for pic in read(path)['pictures']:
                if pic.get('provider','Mapillary')!='Mapillary' or not str(pic.get('id','')).isdigit():
                    continue
                shots.add(str(pic['id']))
                if pic.get('sequence'):
                    wanted.add(str(pic['sequence']))
    if selected_only:
        known = {m['id'] for path in (WORK/'meta').glob('*/*.json') for m in read(path)}
        fetch(sorted(shots-known), 'selected'+str(priority), 4)
        return
    ix = index()
    ids = [i for i,v in ix.items() if v[3] in wanted]
    known = {m['id'] for path in (WORK/'meta').glob('*/*.json') for m in read(path)}
    missing = [i for i in ids if i not in known]
    missing.extend(sorted(shots-known))
    # Include existing records within this job for download recovery.
    folder = WORK/'meta'/('used'+str(priority))
    missing += [m['id'] for path in folder.glob('*.json') for m in read(path)]
    missing = list(dict.fromkeys(missing))
    print(priority, len(wanted), 'used sequences,', len(missing), 'images including recovery', flush=True)
    del ix, known
    fetch(missing, 'used'+str(priority), 4)
    write(WORK/f'selection-{priority}.json', dict(started_ns=started,images=len(shots),sequences=len(wanted)))


def stage(label, *commands):
    prefix = [os.environ['HEAVY']] if os.environ.get('HEAVY') else []
    print(time.strftime('%F %T'),label,flush=True)
    write(WORK/'status.json', dict(stage=label, started=int(time.time()), pid=os.getpid()))
    # Processes exit between stages, so image buffers and point clouds never
    # accumulate. Keep all arguments free of keys and CDN addresses.
    if len(commands)>1:
        commands = [('run.py','--batch',json.dumps(commands))]
    for args in commands:
        cmd = [*prefix,sys.executable,'-u',str(HERE/args[0]),*map(str,args[1:])]
        for delay in [0,15,60]:
            if delay:
                time.sleep(delay)
            ret = subprocess.run(cmd,check=False)
            if not ret.returncode:
                break
        else:
            raise RuntimeError(f'{label} failed after three tries')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('priorities',nargs='*',type=int,default=[1,2,3,4])
    parser.add_argument('--batch',help=argparse.SUPPRESS)
    parser.add_argument('--used',action='store_true')
    parser.add_argument('--selected',action='store_true')
    parser.add_argument('--resume-soho',action='store_true',help='Start at already fitted Soho')
    parser.add_argument('--refresh',action='store_true',help='Revisit sequences chosen by photos')
    args = parser.parse_args()
    if args.batch:
        # One admission for several short consecutive steps, never nested slots.
        for script,*values in json.loads(args.batch):
            if script not in ('run.py','survey.py','fit.py','evidence.py','pairs.py','report.py','ties.py','changes.py','routes.py','bend.py'):
                raise ValueError('Unknown survey step')
            subprocess.run([sys.executable,'-u',str(HERE/script),*map(str,values)],check=True)
        return
    if args.used or args.selected:
        used(args.priorities[0], args.selected)
        return
    WORK.mkdir(exist_ok=True,parents=True)
    with (WORK/'run.lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        if 2 in args.priorities and (WORK/'controls.json').exists() and not args.refresh:
            stage('story road cameras',('routes.py',),('fit.py',3),('evidence.py',2),('bend.py',1,2,'--apply'))
        for p in args.priorities:
            if not (args.resume_soho and p==1):
                catalogue = [] if args.refresh else [('survey.py',p)]
                stage(f'{p} survey catalogue',*catalogue,('run.py','--used',p))
                stage(f'{p} registration',('fit.py',3),('evidence.py',p),
                      ('bend.py',p,'--apply'),
                      ('report.py',))
            stage(f'{p} two-view checks',('pairs.py',p,4),('report.py',))
            stage(f'{p} neighbour ties',('ties.py',p))
            if p==args.priorities[-1]:
                stage('changes', ('changes.py',),('report.py',))
        write(WORK/'status.json',dict(stage='finished',priorities=args.priorities,finished=int(time.time())))


if __name__ == '__main__':
    main()
