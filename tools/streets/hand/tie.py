"""Puts one camera of a bench where it really stood, by points you know on one long wall: its corners, its axis, things that are equally high.
Read them off a sheet drawn from that camera. Handy where a building is 100 m long, no house beside it can be fitted, and heights drift from one end to the other.

  tie.py "<bench>" <key> <shot, or rank as on the sheet> 105.2,20=111.2,- 49.5,31=55.6,- 66,23.2=-,a 100,22.45=-,a [--run]
       what the sheet says = what is true: x,y on both sides; '-' unknown; a letter: unknown, but the same wherever the letter stands;
       sums work too, for bays that repeat or mirror: 9.4,24.8=55.6-a-4*p,h
  --run  gives the other cameras of the same drive the same correction, as a start
"""
import json, math, re, sys
import numpy as np
from scipy.optimize import least_squares
from lens import frame
from survey import Street


def turn(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def main():
    run = '--run' in sys.argv; name, key, which, *ties = [a for a in sys.argv[1:] if a != '--run']; st = Street(name); f = st.front(key); a, t, n = frame(f); T, N = np.array([t[0], 0, t[1]]), np.array([n[0], 0, n[1]])
    s = next((q for q in st.shots if str(q['id']) == which), None) or st.best(f, 0, f['length'])[int(which)][1]; v = np.array([s['x'], s['z']]) - a; c, D, h = float(v @ t), float(v @ n), s['h']; P = []; letters = {}
    for w in ties:
        l, r = w.split('='); x, y = map(float, l.split(',')); X, Y = r.split(','); P.append((T * (x - c) + np.array([0, y - h, 0]) - N * D, X, Y))
        for q in re.findall('[a-z]', X + Y): letters.setdefault(q, 3 + len(letters))
    val = lambda q, p: float(eval(q, {}, {k: p[i] for k, i in letters.items()}))
    def seen(p, d): e = turn(p[2]) @ d; k = p[1] / -(e @ N); return p[0] + k * (e @ T), h + k * e[1]
    def off(p):
        o = []
        for d, X, Y in P: x, y = seen(p, d); o += ([x - val(X, p)] if X != '-' else []) + ([2 * (y - val(Y, p))] if Y != '-' else [])
        return o + [.02 * (p[1] - D), 1.5 * p[2]]
    p = least_squares(off, [c, D, 0] + [15.] * len(letters)).x
    print(f"{s['id']} {s['day']}: along {c:.1f} -> {p[0]:.1f}, from the wall {D:.1f} -> {p[1]:.1f}, turned {math.degrees(p[2]):+.1f} degrees; " + ', '.join(f'{k} = {p[i]:.2f} m' for k, i in letters.items()) + '; left over ' + ' '.join(f'{100 * o:.0f}' for o in off(p)[:-2]) + ' cm')
    move = T * (p[0] - c) + N * (p[1] - D); j = json.load(open(f'{st.dir}/street.json'))
    for q in j['shots']:
        if str(q['id']) == str(s['id']) or run and q['run'] == s['run']: q['x'] += float(move[0]); q['z'] += float(move[2]); q['R'] = (np.array(q['R']) @ turn(p[2]).T).tolist(); q['tied'] = True; q.pop('raw', None)
    json.dump(j, open(f'{st.dir}/street.json', 'w'))


if __name__ == '__main__': main()
