"""Fetches the recordings some sounds are cut from into data/raw/audio: about 60 MB. Only needed to make those sounds again.

    python3 tools/audio/fetch.py

Every file, who made it and its licence is in sources.json, and in public/credits.json for the player. Each one is checked against the
copy the sounds were cut from.
"""
import hashlib
import json
import pathlib
import subprocess
import time

HERE = pathlib.Path(__file__).resolve().parent
RAW = HERE.parent.parent / 'data/raw/audio'


def same(path, sha1):
    return path.exists() and hashlib.sha1(path.read_bytes()).hexdigest() == sha1


if __name__ == '__main__':
    RAW.mkdir(parents=True, exist_ok=True)
    for s in json.loads((HERE / 'sources.json').read_text()):
        p = RAW / s['file']
        if same(p, s['sha1']):
            continue
        subprocess.run(['curl', '-sSfL', '--retry', '5', '--retry-delay', '20', '-A', 'sound-fetch/1.0 (generic script)', '-o', str(p), s['url']], check=True)
        print('ok     ' if same(p, s['sha1']) else 'CHANGED', s['file'], flush=True)
        time.sleep(3)  # Commons asks scripts to take their time.
