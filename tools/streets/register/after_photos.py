"""Queue one catch-up pass if Photos finishes choosing cameras after registration."""
import fcntl
import json
import os
from pathlib import Path
import subprocess
import sys


def wait_for_release(path):
    # Both producers have their own exclusive locks. Release each shared
    # lock immediately, before touching the other queue or requesting a slot.
    with path.open('rb') as lock:
        fcntl.flock(lock,fcntl.LOCK_SH)


def needed(progress, status, selection):
    photo = json.loads(progress.read_bytes())
    survey = photo.get('stage')=='survey' and 'counts' in photo
    if not survey and not photo.get('finished') and ('through' in photo or 'stage' in photo or 'counts' not in photo):
        raise RuntimeError('Photo queue interrupted before completing the selection')
    report = json.loads(status.read_bytes())
    if report.get('stage')!='finished' or report.get('priorities')!=[1,2,3,4]:
        raise RuntimeError('Zone survey interrupted before all four areas finished')
    return not selection.exists() or json.loads(selection.read_bytes())['started_ns'] < progress.stat().st_mtime_ns


def main():
    root = Path(os.environ['STREETS'])
    work,photos = root/'register',root/'photos'
    with (work/'after-photos.lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        print('Waiting for photo selection and registration to finish',flush=True)
        wait_for_release(work/'run.lock')
        # Photos may restart or change its selection process mid-survey.
        # Observe its latest queue only after the first registration ends.
        wait_for_release(photos/'queue.lock')
        if needed(photos/'progress.json',work/'status.json',work/'selection-4.json'):
            print('Checking sequences selected after the first survey',flush=True)
            subprocess.run([sys.executable,'-u',str(Path(__file__).with_name('run.py')),'--refresh'],check=True)
        print('Photo selection checked',flush=True)


if __name__=='__main__':
    main()
