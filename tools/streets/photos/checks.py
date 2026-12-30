"""Evidence for accepting a street fit. Lack of a measurement is not agreement."""
import numpy as np


def track(check):
    # The kit's final robust weight is 1/(1+(error/.5)^2)^2, inliers > .4.
    sides = check['walls']
    kept = [sum(1/(1+(e/.5)**2)**2 > .4 for e in errors) for errors in sides]
    seams = check.get('seams', [])
    walls = len(kept) == 2 and min(kept) >= 2 and sum(kept) >= max(5, sum(map(len,sides))/3)
    aligned = len(seams) == 2 and all(v['count'] >= 2 and abs(v['residual']) <= .3
                                      and v['contrast'] >= 1.05 for v in seams)
    return dict(inliers=kept, total=list(map(len, sides)), walls=walls, aligned=aligned, seams=seams)


def grade(fronts, checks):
    runs = {r: track(c) for r,c in checks.items()}
    eligible = [r for r,c in runs.items() if c['walls'] and c['aligned']]
    reasons = []
    if not any(c['walls'] for c in runs.values()): reasons.append('both walls')
    if not eligible: reasons.append('seams')
    courses = [[f['course'] for f in fronts if f.get('course') and (f['offset'] > 0) == right]
               for right in (False,True)]
    medians = [round(float(np.median(side)), 2) if side else None for side in courses]
    # Need two distinct brick-bearing fronts. Where both sides have readings, both must agree.
    readings = courses[0]+courses[1]
    if len(readings) < 2:
        reasons.append('insufficient brick')
    elif (sum(abs(mm - 75) <= 3.75 for mm in readings) < 2 or
          any(abs(mm - 75) > 3.75 for mm in medians if mm is not None)):
        reasons.append('brick scale')
    return dict(accepted=not reasons, reasons=reasons, runs=runs, eligible=eligible,
                brickMm=courses, medianMm=medians)


def score(result):
    g = result['grade']
    aligned = [r for r,c in g['runs'].items() if c['aligned']]
    # For a failed stretch retain the best diagnostic picture, always marked rough.
    return (g['accepted'], bool(g['eligible']), bool(aligned), -len(g['reasons']),
            sum(sum(v['inliers']) for v in g['runs'].values()), len(result['shots']))


def adjustments(st):
    """The kit's --back suggestion, only for a cluster of consistent local measurements."""
    changes = {}
    for f in st.fronts:
        nearby = [g for g in st.fronts if g['side'] == f['side']
                  and abs(g['s']-f['s']) < 30 and g.get('course')]
        if len(nearby) < 3:
            continue
        mm = np.array([g['course'] for g in nearby])
        typical = float(np.median(mm))
        if abs(typical-75) <= 3.75 or np.count_nonzero(abs(mm-typical) <= 3) < 3:
            continue
        distances = [view[2] for g in nearby for view in st.best(g,0,g['length'])]
        if distances:
            delta = float(np.median(distances)) * (75/typical-1)
            if abs(delta) <= 2.2:
                changes[f['key']] = round(delta,2)
    return changes
