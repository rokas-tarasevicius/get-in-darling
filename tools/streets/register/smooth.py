"""Combine adjacent windows without tearing apart the surveyed trajectory."""
from collections import defaultdict

import numpy as np
from scipy.linalg import solve_banded
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation


def chain(y, precision, link, step):
    # Minimise sum_i precision_i*|x_i-y_i|² + link_i*|(x_i+1-x_i)-step_i|².
    cost = np.zeros((3, len(y)))
    cost[1] = precision
    cost[1, :-1] += link
    cost[1, 1:] += link
    cost[0, 1:] = -link
    cost[2, :-1] = -link
    b = precision[:, None]*y
    b[1:] += step*link[:, None]
    b[:-1] -= step*link[:, None]
    return solve_banded((1, 1), cost, b)


def revisits(c, timestamps, shift, angles, quality):
    # Several surveys return along the same street minutes later. If the
    # fitted turns disagree, favour the common correction and downgrade it.
    # Keep crossing streets and unrelated passes independent.
    if len(c)<6 or np.ptp(timestamps)<120000:
        return
    direction = np.gradient(c,axis=0)
    direction /= np.maximum(np.linalg.norm(direction,axis=1,keepdims=True),.001)
    tree = cKDTree(c)
    field = np.c_[shift, angles]
    weight = quality.copy()
    for j, neighbours in enumerate(tree.query_ball_point(c,12)):
        idx = np.array(neighbours)
        parallel = abs(direction[idx]@direction[j])>.85
        away = abs(timestamps[idx]-timestamps[j])>120000
        good = weight[idx]>.18
        if not (parallel & away & good).any():
            continue
        idx = idx[parallel & good]
        d = np.linalg.norm(c[idx]-c[j],axis=1)
        local = field[idx].copy()
        rel = c[j]-c[idx]
        local[:,:2] += rel*local[:,5:6] + rel[:,::-1]*local[:,3:4]*[1,-1]
        w = np.exp(-d*d/100)*weight[idx]
        mean = np.average(local,axis=0,weights=w)
        spread = np.sqrt(np.average(np.sum((local[:,:2]-mean[:2])**2,axis=1),weights=w))
        turn = np.sqrt(np.average(np.sum((local[:,2:5]-mean[2:5])**2,axis=1),weights=w))
        if spread<.3 and turn<.01:
            continue
        # Do not impose one trajectory on two independently drifting passes.
        # A large conflict is evidence against both proposed corrections.
        trust = min(1., .5/max(spread,.01), .014/max(turn,.001))
        shift[j] = mean[:2]*trust
        angles[j] = mean[2:]*trust
        quality[j] = min(.35,quality[j]*trust)


def regularise(meta, given, observations):
    groups = defaultdict(list)
    for i, m in meta.items():
        groups[m['sequence']].append(i)
    fits = {}
    for ids in groups.values():
        ids.sort(key=lambda i: meta[i]['captured_at'])
        if not any(i in observations for i in ids):
            continue
        data = np.array([observations.get(i, [0.]*7) for i in ids])
        c = np.array([given[i][0] for i in ids])
        timestamps = np.array([meta[i]['captured_at'] for i in ids])
        dt = np.diff(timestamps)/1000
        dc = np.diff(c, axis=0)
        dist = np.linalg.norm(dc, axis=1)
        same = np.array([meta[i].get('cluster') == meta[j].get('cluster') for i,j in zip(ids, ids[1:])], bool)
        close = (dist < 14) & (dt < 15)
        link = close * np.where(same, 1., .22) / (1. + (dist/3)**2)
        weight = .006 + data[:, 6]**2
        angles = chain(data[:, 2:6], weight, link*8, np.zeros((len(link), 4)))
        yaw, scale = ((angles[1:]+angles[:-1])/2)[:, 1], ((angles[1:]+angles[:-1])/2)[:, 3]
        # Adjacent cameras should retain their relative baseline after we turn
        # and scale it. Transport offsets about the local pivot before filtering.
        step = dc*scale[:, None] + dc[:, ::-1]*np.c_[yaw, -yaw]
        shift = chain(data[:, :2], weight, link*20, step)
        depart = np.linalg.norm(shift-data[:, :2], axis=1)
        residual = np.linalg.norm(np.diff(shift, axis=0)-step, axis=1)
        tension = np.maximum(np.r_[0, residual], np.r_[residual, 0])
        quality = data[:, 6]/(1+depart*.4+tension*1.5)
        revisits(c, timestamps, shift, angles, quality)
        for j,i in enumerate(ids):
            method, sure = 'walls', quality[j]
            if data[j, 6] < .12:
                # Only bridge short holes bracketed on both sides by fits.
                if j == 0 or j+1 == len(ids) or not close[j-1:j+1].all():
                    continue
                if min(data[j-1,6],data[j+1,6]) < .35 or tension[j] > .15:
                    continue
                method, sure = 'neighbours', .26
            turn = Rotation.from_rotvec(angles[j,:3]).as_matrix()
            fits[i] = dict(xz=c[j]+shift[j], R=given[i][1]@turn.T, sure=round(float(sure),3), method=method)
    return fits
