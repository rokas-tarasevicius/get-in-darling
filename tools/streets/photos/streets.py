"""Fit one stretch at a time with the surveyors' camera and wall model."""
import concurrent.futures as cf
import json
import shutil
import subprocess
import os
from pathlib import Path
import sys

import numpy as np
from shapely.geometry import LineString
from shapely.ops import substring

from cameras import Source
from checks import adjustments, grade, score, track
from deliver import Fitted, deliver, key
from run import extend_heights
from zone import write

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'hand'))
import lens
import survey
from upright import level


def stretches(street):
    """Give each wall one owner, with overlap for fitting the neighbours."""
    line = LineString(street['axis'])
    fronts = street['fronts']
    if not fronts or line.length < 1:
        return
    lo = max(0., min(f['s'] - f['length']/2 for f in fronts))
    hi = min(line.length, max(f['s'] + f['length']/2 for f in fronts))
    n = max(1, round((hi-lo)/250))
    limits = np.linspace(lo, hi, n+1)
    for i, (a, b) in enumerate(zip(limits, limits[1:])):
        owned = [f for f in fronts if (not i or a <= f['s']) and (i == n-1 or f['s'] < b)]
        if not owned:
            continue
        start = max(0., min(a-30, min(f['s']-f['length']/2 for f in owned)))
        end = min(line.length, max(b+30, max(f['s']+f['length']/2 for f in owned)))
        axis = list(substring(line, start, end).coords)
        near = [dict(f, s=round(f['s']-start, 2)) for f in fronts if start-6 <= f['s'] <= end+6]
        yield dict(name=street['name'], start=round(start, 2), axis=axis, fronts=near,
                   keys=[f['key'] for f in owned], index=i)


def cache(folder):
    lens.PANOS = survey.PANOS = str(folder)


def verify_back(axis, fronts, poses, checks, good, changes, pool):
    """Check a scale correction independently above the original 4.5–9 m bands."""
    adjusted = [dict(f, push=round(f['push']+changes.get(f['key'],0),2)) for f in fronts]
    fresh = {r: dict(walls=c['walls']) for r,c in checks.items()}
    survey.slide(axis, poses, adjusted, pool, fresh, sparse=True)
    eligible = {r for r,c in fresh.items() if track(c)['walls'] and track(c)['aligned']}
    if eligible != good:
        return
    st = survey.Street.fitted(adjusted,[p for p in poses if p['run'] in good])
    jobs = [(f,[p for _,p,d,o in st.best(f,0,f['length'],6) if abs(o)<7 and d<16][:3],9.2,11.6)
            for f in adjusted if f['key'] in changes and f['length'] > 3.4]
    for (f,*_), value in zip(jobs,pool.map(survey.bricks,jobs)):
        f['course'] = value and round(1000*value,1)
    for side in {f['side'] for f in adjusted if f['key'] in changes}:
        test = [f.get('course') for f in adjusted if f['side']==side and f['key'] in changes and f.get('course')]
        if len(test)<2 or abs(float(np.median(test))-75)>3.75:
            return
    if grade(adjusted,fresh)['accepted']:
        return adjusted, poses, fresh


def fit(part, meta, folder, jobs=4):
    cache(folder)
    fronts = [f.copy() for f in part['fronts']]
    axis, checks = part['axis'], {}
    shots = survey.camera_poses(meta)
    with cf.ProcessPoolExecutor(jobs, initializer=cache, initargs=(folder,)) as pool:
        list(pool.map(lens.shrink, [p['id'] for p in shots], chunksize=3))
        shots = list(pool.map(level, shots, chunksize=3))
        original = shots
        shots, curve = survey.register(axis, shots, fronts, pool, checks, sparse=True)
        correction = None
        if curve is not None:
            poses = [p.copy() for p in shots]
            survey.slide(axis, shots, fronts, pool, checks, sparse=True)
            good = {r for r, c in checks.items() if track(c)['walls'] and track(c)['aligned']}
            measured = [p for p in shots if p['run'] in good] or shots
            st = survey.Street.fitted(fronts, measured)
            survey.scale(st, pool, reach=16)
            if good and 'brick scale' in grade(fronts,checks)['reasons']:
                changes = adjustments(st)
                corrected = changes and verify_back(axis,fronts,poses,checks,good,changes,pool)
                if corrected:
                    correction = dict(before=grade(fronts,checks)['brickMm'],back=changes)
                    fronts, shots, checks = corrected
        # Keep short runs at the ends solely as provisional views. They must
        # not take part in the checks or inherit a passing camera grade.
        if curve is not None:
            along = [survey.along(axis, (p['x'], p['z']))[0] for p in shots]
            for p in original:
                if p['run'] in checks: continue
                s = survey.along(axis, (p['x'], p['z']))[0]
                if min(abs(x-s) for x in along) > 12:
                    shots.append(dict(p,unfitted=True))
        else:
            shots = [dict(p,unfitted=True) for p in shots]
    return dict(fronts=fronts, shots=shots, grade=dict(grade(fronts,checks),correction=correction))


def fetch(root, folder, ids):
    """Private work cache for one stretch. Reuse existing survey photos read-only."""
    pending = []
    for i in ids:
        dest = folder/(i+'.jpg')
        if dest.exists() and dest.with_suffix('.json').exists():
            continue
        other = Path(os.environ.get('STREET_PHOTO_CACHE',root/'hand/panoramas'))/(i+'.jpg')
        if other.exists() and other.with_suffix('.json').exists():
            shutil.copyfile(other, dest)
            shutil.copyfile(other.with_suffix('.json'),dest.with_suffix('.json'))
        else:
            pending.append(i)
    if pending:
        src = Source(threads=5)
        try:
            for n in range(0,len(pending),24):
                if shutil.disk_usage(root).free < 26*1024**3:
                    raise SystemExit(75)
                chunk = pending[n:n+24]
                src.prepare(chunk)
                for i, future in [(i,src.load(i)) for i in chunk]:
                    data = future and future.result()
                    if not data or data[:2] != b'\xff\xd8':
                        continue
                    rec = src.meta[i].copy()
                    rec.pop('thumb_original_url',None)
                    (folder/(i+'.jpg')).write_bytes(data)
                    write(folder/(i+'.json'),rec)
                src.frames.clear()
        finally:
            src.pool.shutdown()
    meta = []
    for i in ids:
        path = folder/(i+'.json')
        if not path.exists():
            continue
        m = json.loads(path.read_bytes())
        if (m.get('camera_type') in ('spherical','equirectangular') and m.get('computed_rotation')
                and m.get('computed_geometry') and m.get('sequence') and (m.get('creator') or {}).get('username')):
            meta.append(m)
    return meta


def try_tracks(root, part, folder):
    """Try different runs, then a joint fit across the two groups."""
    seen, logs, best, previous = set(), [], None, []
    for trial in range(3):
        runs = survey.listing(part['axis'],'2023-01',exclude=seen,count=2,grouped=True)
        if not runs:
            if len(logs) != 2:
                break
            runs = {r: ids for group in previous for r, ids in group.items()}
        seen.update(runs)
        previous.append(runs)
        ids = list(dict.fromkeys(i for values in runs.values() for i in values))
        meta = fetch(root,folder,ids)
        if not meta:
            logs.append(dict(requested=len(ids), received=0, reasons=['no usable panoramas']))
            continue
        result = fit(part, meta, folder)
        logs.append(dict(requested=len(ids), received=len(meta), **result['grade']))
        if best is None or score(result) > score(best):
            best = dict(result, trial=trial)
        if result['grade']['accepted']:
            break
    if best is None:
        if logs: raise ConnectionError('Panoramas unavailable')
        best = dict(fronts=[dict(f,push=0.) for f in part['fronts']], shots=[],
                    grade=grade([],{}), trial=None)
        best['grade']['reasons'] = ['no recent panorama run']
    return best, logs


def work(root, mapfile, n):
    out = root/'photos'
    part = list(stretches(json.loads(mapfile.read_bytes())))[n]
    ref = f'{mapfile.stem}-{n}'
    folder = out/'survey/scratch'
    # Only the queue's work directory is disposable, never a hand cache.
    if folder.is_dir():
        shutil.rmtree(folder)
    folder.mkdir()
    try:
        result, logs = try_tracks(root, part, folder)
        wanted = {key(f) for f in part['fronts']}
        rows = {r['key']:r for r in json.loads((out/'fronts.json').read_bytes()) if r['key'] in wanted}
        extend_heights(root, list(rows.values()))
        scene = Fitted(root, folder)
        outcomes = deliver(scene, part, result, rows, ref)
        reference = dict(name=part['name'], start=part['start'], index=n, trial=result['trial'],
                         accepted=result['grade']['accepted'], reasons=result['grade']['reasons'],
                         attempts=logs, outcomes=outcomes)
        write(out/'survey'/(ref+'.json'), reference)
        print(ref,len(outcomes),'fronts',sum(v=='good' for v in outcomes.values()),'good',reference['reasons'])
    finally:
        shutil.rmtree(folder,ignore_errors=True)


def prepare(root, path, name, edge):
    tmp = path.with_suffix('.tmp')
    subprocess.run(['node','tools/run.mjs','tools/streets/hand/street.ts',str(tmp),name,
                    '--edge='+edge], check=True)
    street = json.loads(tmp.read_bytes())
    street['parts'] = len(list(stretches(street)))
    write(path,street)


if __name__ == '__main__':
    root, mode, path, *args = sys.argv[1:]
    if mode == 'map':
        prepare(Path(root),Path(path),*args)
    else:
        work(Path(root),Path(path),int(args[0]))
