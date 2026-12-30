"""Minuet: music for people with a second staircase. Pastiche, written out by hand; none of these composers existed."""
from machines import *

chords = lambda s: [w.split('+') for w in s.replace('|', ' ').split()]


def broken(p, order, long, each, at=0., vel=.6):
    """Chords into figures: `order` picks notes from each chord in turn, one every `long` beats, for `each` beats a chord. Everything rings until the chord changes, as with the pedal down."""
    out = []
    for i, c in enumerate(p):
        k = int(round(each / long))
        for j in range(k): out.append([at + i * each + j * long, each - j * long, midi(c[order[j % len(order)] % len(c)]), vel * (1.12 if j == 0 else .86 + .1 * (j % 3 == 0))])
    return out


def louder(p, points):
    """Dynamics by hand: [(beat, how hard)]."""
    b, v = zip(*points); return [[a, d, n, min(1., q * float(np.interp(a, b, v)))] for a, d, n, q in p]


def nocturne():
    """Nocturne No. 11 in D flat. Adelaide Finch, who was told not to."""
    turns = [(0, 50), (4, 56), (14, 62), (18, 60), (30, 62), (34, 50), (36, 56), (44, 64), (54, 72), (57, 66), (59, 50), (60, 50), (62, 56), (76, 58), (80, 50), (84, 47), (90, 42), (92, 30), (96, 26)]; m = Mix(96, Tempo(50, turns), 3.5)
    lh = chords('db2+ab2+f3+ab3 ab2+db3+f3+ab3 | db2+ab2+f3+ab3 ab2+db3+f3+ab3 | bb1+f2+db3+ab3 eb2+bb2+gb3+db4 | ab1+eb2+c3+gb3 ab1+gb2+c3+a3 | db2+ab2+f3+ab3 c2+a2+eb3+f3 | bb1+f2+db3+f3 ab1+f2+db3+f3 | gb1+db2+bb2+gb3 g1+db2+bb2+e3 | ab1+f2+db3+ab3 ab1+eb2+c3+gb3 | db2+ab2+f3+ab3 db2+ab2+f3+ab3 |'
                'bb1+f2+db3+f3 c2+a2+eb3+f3 | db2+bb2+f3+bb3 eb2+bb2+gb3+bb3 | gb1+db2+bb2+gb3 g1+eb2+bb2+db3 | ab1+eb2+c3+ab3 a1+gb2+c3+eb3 | bb1+f2+db3+bb3 gb1+db2+bb2+gb3 | eb2+bb2+gb3+db4 ab1+eb2+c3+gb3 |'
                'db2+ab2+f3+ab3 ab2+db3+f3+ab3 | bb1+f2+db3+ab3 eb2+bb2+gb3+db4 | ab1+eb2+c3+gb3 ab1+gb2+c3+a3 | db2+ab2+f3+ab3 cb2+ab2+f3+ab3 | bb1+gb2+db3+gb3 a1+gb2+db3+gb3 | ab1+f2+db3+ab3 ab1+eb2+c3+gb3 | db2+ab2+f3+ab3 db2+a2+gb3+a3 | db2+ab2+f3+ab3 db2+a2+gb3+a3')
    left = broken(lh, [0, 1, 2, 3, 2, 1], 1 / 3, 2., 0, .5) + [[92 + .16 * i, 4, midi(k), .42] for i, k in enumerate(('db2', 'ab2', 'f3', 'ab3', 'db4'))]
    tune = part('f5:3 gb5:1/3 f5:1/3 e5:1/3 | f5:1 db6:2! c6:.5 bb5:.5 | bb5:1! ab5:1 gb5:.5 a5:.5 ab5:.5 gb5:.5 | f5:2 f5:.5? g5:.5 a5:.5 c6:.5 | db6:1.5! c6:.25 db6:.25 bb5:1 f5:1? | gb5:1 bb5:1 db6:1! bb5:.5 g5:.5 | ab5:1.5 f5:.5 eb5:1.5 c5:.5? | db5:2.5 f5:.5 bb5:.5 c6:.5 |'
                'db6:1.5! c6:.5 a5:1 c6:1 | bb5:1.5 f5:.5 gb5:1 bb5:1 | db6:1.5 bb5:.5 db6:1 g5:.5 bb5:.5 | c6:1 eb6:1 gb6:1! eb6:.5 c6:.5 | f6:2! db6:1 bb5:1 | gb6:1! eb6:.5 db6:.5 c6:.25 bb5:.25 ab5:.25 gb5:.25 f5:.25? eb5:.25? db5:.25? c5:.25? |'
                'f5:2 gb5:.25 f5:.25 e5:.25 f5:.25 ab5:.5 c6:.5 | db6:2! c6:1/3 cb6:1/3 bb5:1/3 gb5:1 | bb5:.5! c6:.25 bb5:.25 ab5:1 gb5:.5 a5:.5 ab5:.25 gb5:.25 f5:.25 eb5:.25 | f5:1.5 ab5:.5 cb6:1! ab5:.5 f5:.5 | bb5:1.5! db6:.5 a5:1 gb5:1 | ab5:1 f5:1 eb5:1.5 c5:.5? |'
                'db5:1 f5:.5 ab5:.5 a5:1 gb5:1? | f5:.5 ab5:.5 db6:1 a5:.5 db6:.5 gb6:1? |', 4, .72) + [[92.9, 4, midi('db6'), .3], [93.3, 4, midi('f6'), .36]]
    under = [[a, d, n - 12, v * .62] for a, d, n, v in tune if 48 <= a < 60]
    shape_ = [(0, .72), (4, .8), (12, 1.), (18, .85), (24, 1.02), (34, .78), (38, .95), (48, 1.15), (56, 1.42), (58, 1.3), (60, .72), (64, .74), (70, .84), (80, .72), (88, .55), (96, .45)]
    m.ring('left', 'piano', loose(louder(left, shape_), 9, .08, 56), 1, .35, 5., 1.5, 7, .12); m.ring('right', 'piano', loose(louder(tune + under, shape_), 7, .05, 56), 1, .45, 5.3, 1.45, 7, .25)
    m.level(left=-25, right=-18.5); m['left'] = narrow(m['left'], .5) * np.array([1.1, .9]); m['right'] = narrow(m['right'], .5) * np.array([.93, 1.07]); m['hall'] = wet(m['left'] * .8 + m['right'], room(2.5, 4300, .022, 21)) * .15; return m, dict(intro=4, outro=88, lean=.35)


SCALE = lambda key, n: key + 12 * (n // 7) + (0, 2, 4, 5, 7, 9, 11)[n % 7]


def harpsichord_concerto():
    """Concerto in D, first movement. Tobias Grout, 1725, or it would have been."""
    end = 140; m = Mix(end, Tempo(104, [(30, 104), (32, 100), (33, 104), (108, 104), (111, 92), (112, 104), (134, 104), (138, 80), (139.9, 66), (140, 50)]), 3.); D = 62  # d4
    # The tune that keeps coming back. Eight bars: a fanfare, a run down the circle of fifths, and a full stop.
    fan = 'd5:.5! d5:.25 d5:.25 a5:.5! f#5:.5 d5:.5 a4:.5 d5:.5 f#5:.5 | e5:.5! e5:.25 e5:.25 a5:.5! g5:.25 f#5:.25 e5:.5 c#5:.5 a4:.5 a5:.5 |'
    run = lambda up=0: [[o + .25 * i if i < 4 else o + 1 + .5 * (i - 4), .25 if i < 4 else .5, SCALE(D + 12, s + d) + up, .72 + .12 * (i == 0)] for p, r in enumerate((0, -1, -2, -3)) for h, s in enumerate((r, r + 1)) for o in (8 + p * 4 + h * 2,) for i, d in enumerate((4, 3, 2, 3, 4, 2))]
    stop = part('g5:.5! b5:.5 e5:.5 g5:.5 f#5:.25 e5:.25 d5:.25 e5:.25 c#5:.5 e5:.5 | d5:.5! a4:.5 d5:1!', 24); v1 = part(fan) + run() + stop
    v2 = part('d5:.5! d5:.25 d5:.25 f#5:.5! d5:.5 a4:.5 f#4:.5 a4:.5 d5:.5 | c#5:.5! c#5:.25 c#5:.25 e5:.5! e5:.25 d5:.25 c#5:.5 a4:.5 e4:.5 e5:.5 |') + [[a, d, SCALE(D + 12, s + g - 2), v * .95] for (a, d, n, v), (s, g) in zip(run(), [(s, g) for r in (0, -1, -2, -3) for s in (r, r + 1) for g in (4, 3, 2, 3, 4, 2)])] + part('b4:.5! d5:.5 b4:.5 e5:.5 a4:1 a4:.5 c#5:.5 | a4:.5! f#4:.5 f#4:1!', 24)
    va = part("f#4:.5 f#4:.5 a4:.5 f#4:.5 f#4:.5 d4:.5 f#4:.5 a4:.5 | a4:.5 a4:.5 c#4:.5 e4:.5 a4:.5 e4:.5 c#4:.5 c#4:.5 | a4:.5 a4:.5 a4:.5 a4:.5 g4:.5 g4:.5 g4:.5 g4:.5 | g4:.5 g4:.5 g4:.5 g4:.5 f#4:.5 f#4:.5 f#4:.5 f#4:.5 | f#4:.5 f#4:.5 f#4:.5 f#4:.5 e4:.5 e4:.5 e4:.5 e4:.5 | e4:.5 e4:.5 e4:.5 e4:.5 d4:.5 d4:.5 d4:.5 d4:.5 | g4:.5 g4:.5 e4:.5 e4:.5 e4:.5 d4:.5 e4:.5 g4:.5 | f#4:.5! d4:.5 d4:1!", 0, .62)
    vc = part("d3:.5! d3:.5 f#3:.5 d3:.5 a2:.5 d3:.5 f#3:.5 d3:.5 | a2:.5! a2:.5 c#3:.5 a2:.5 a3:.5 g3:.5 f#3:.5 e3:.5 | d3:.5! d3:.5 f#3:.5 d3:.5 g3:.5 g2:.5 b2:.5 g2:.5 | c#3:.5! c#3:.5 e3:.5 c#3:.5 f#3:.5 f#2:.5 a2:.5 f#2:.5 | b2:.5! b2:.5 d3:.5 b2:.5 e3:.5 e2:.5 g2:.5 e2:.5 | a2:.5! a2:.5 c#3:.5 a2:.5 d3:.5 d2:.5 f#2:.5 d2:.5 | e2:.5! g2:.5 b2:.5 e2:.5 a2:.5 b2:.5 c#3:.5 a2:.5 | d3:.5! a2:.5 d2:1!", 0, .72)
    band = lambda at, up=0, keep=lambda b: True, shift_=lambda b: b: {k: [[at + shift_(a), d, n + up, v] for a, d, n, v in p if keep(a)] for k, p in dict(v1=v1, v2=v2, va=va, vc=vc).items()}
    first, last = band(0), band(108); mid = band(64, -5, lambda b: b < 8 or b >= 24, lambda b: b if b < 8 else b - 16); solo = {k: [] for k in first}
    # The first solo: the harpsichord talks without breathing, and moves house from D to A.
    ch1 = chords('d4+a4+d5+f#5 d4+a4+d5+f#5 | d4+b4+d5+g5 d4+a4+d5+f#5 | c#4+a4+e5+g5 d4+a4+d5+f#5 | d4+b4+d5+f#5 e4+g#4+d5+e5 | c#4+a4+c#5+e5 c#4+a4+c#5+f#5 | d4+b4+d5+f#5 d4+g#4+b4+e5 | c#4+a4+c#5+e5 d4+a4+b4+f#5 | e4+a4+c#5+e5 e4+g#4+b4+d5'); fig = [3, 2, 1, 2, 3, 1, 2, 0]
    rh = [[a, .25, n, v] for a, _, n, v in broken(ch1, fig, .25, 2., 30.5 + 1.5, .72)]; b1 = 'd3 f#3 g3 f#3 e3 d3 b2 g#2 a2 f#2 b2 e3 c#3 d3 e3 e2'.split(); lhs = [[32 + 2 * i, 1., midi(k), .7] for i, k in enumerate(b1)] + [[33 + 2 * i, .9, midi(k) + 12, .55] for i, k in enumerate(b1)]
    # The second is in the minor, wanders down the fifths, and stands on the dominant until somebody lets it in.
    ch2 = chords('b3+f#4+b4+d5 a#3+f#4+c#5+e5 | b3+f#4+b4+d5 b3+f#4+a4+d#5 | b3+g4+b4+e5 c#4+g4+a4+e5 | d4+f#4+a4+d5 d4+g4+b4+d5 | c#4+g4+b4+e5 c#4+f#4+a#4+e5 | b3+f#4+b4+d5 b3+e4+g#4+d5 | a3+e4+a4+c#5 c#4+g4+a4+e5'); fig2 = [0, 1, 2, 3, 2, 3, 1, 2]
    rh2 = [[a, .25, n + 12, v] for a, _, n, v in broken(ch2, fig2, .25, 2., 80, .74)]; b2 = 'b2 f#3 b2 d#3 e3 a2 d3 g2 e3 f#3 b2 e3 a2 a2'.split(); lhs += [[80 + 2 * i, 1., midi(k), .7] for i, k in enumerate(b2)] + [[81 + 2 * i, .9, midi(k) + 12, .55] for i, k in enumerate(b2)]
    scale_up = [[30 + .25 * i, .25, SCALE(D, i), .6 + .02 * i] for i in range(8)] + part('e5:.25 d5:.25 c#5:.25 b4:.25 a#4:.25 b4:.25 c#5:.25 a#4:.25', 78, .66); trem = part('a5:.25 g5:.25 f#5:.25 e5:.25 d5:.25 c#5:.25 b4:.25 a4:.25 b4:.25 c#5:.25 d5:.25 e5:.25 f#5:.25 g5:.25 a5:.25 b5:.25', 104 + .0, .7)
    solo['v1'] = part("r:1 f#5:.5'? r:1.5 f#5:.5'? r:.5 | r:1 g5:.5'? r:1.5 f#5:.5'? r:.5", 32, .5) + part('e5:4 | d5:2 e5:2 | e5:2 f#5:2 | f#5:2 e5:2 | e5:2 f#5:2 | e5:2 d5:2', 40, .34) + part('d5:2 c#5:2 | b4:2 a4:2 | b4:2 c#5:2 | a4:2 b4:2 | b4:2 a#4:2 | b4:2 b4:2 | c#5:4', 80, .36)
    solo['va'] = part('a4:4 | a4:2 g#4:2 | a4:2 a4:2 | b4:2 g#4:2 | a4:2 a4:2 | a4:2 g#4:2', 40, .32) + part('f#4:4 | f#4:4 | g4:2 e4:2 | f#4:2 g4:2 | g4:2 f#4:2 | f#4:2 e4:2 | e4:2 g4:2', 80, .34)
    cont = []
    for at, up in ((0, 0), (108, 0), (64, -5)):
        seq = [(0, 'd4+f#4+a4'), (1, 'd4+f#4+a4'), (2, 'a3+d4+f#4'), (3, 'd4+f#4+a4'), (4, 'c#4+e4+a4'), (5, 'c#4+e4+a4'), (6, 'c#4+e4+a4'), (7, 'a3+c#4+g4')] + ([(8 + 2 * i, c) for i, c in enumerate('d4+f#4+a4 d4+g4+b4 e4+g4+b4 c#4+f#4+a4 d4+f#4+b4 b3+e4+g4 c#4+e4+a4 a3+d4+f#4'.split())] if up == 0 else []) + [(24, 'b3+e4+g4'), (26, 'c#4+e4+g4'), (28, 'a3+d4+f#4'), (29, 'a3+d4+f#4')]
        for b, c in seq:
            b = b if up == 0 or b < 8 else b - 16
            for i, k in enumerate(c.split('+')): cont.append([at + b + .035 * i, .8, midi(k) + up, .55])
    keys = rh + rh2 + lhs + scale_up + trem + cont + [[a, d, n, v * .8] for p in (first, mid, last) for a, d, n, v in p['vc']]
    for k in first:
        name = dict(v1='violins', v2='violins', va='violas', vc='cellos')[k]; spic = dict(v1='violinspic', v2='violinspic', va='violaspic', vc='cellospic')[k]; quick = loose([e for p in (first, mid, last) for e in p[k]], 9, .08, 104)
        m.ring(k, spic, quick, 1, .09, 3.4, 1.1, .7, .02); m.sing(k + 'long', name, [[a, d * .92, n, v * .8] for a, d, n, v in quick if d >= .5], .5, .05, 2.6, up=.03, down=.09); m.sing(k + 'long', name, loose(solo[k], 12, .05, 104), .9, .1, 2.4, up=.09, down=.25) if solo[k] else None
        m.sing(k + 'long', name, [[138, 2.4, midi(dict(v1='d5', v2='a4', va='f#4', vc='d3')[k]), .5]], .8, .05, 4, up=.04, down=.4)
    m.ring('keys', 'harpsichord', loose(keys, 5, .06, 104), 1, .1, 9, .5, 3, .03); m.ring('keys', 'harpsichord', [[138 + .05 * i, 2.6, midi(k), .62] for i, k in enumerate('d2 d3 a3 d4 f#4 a4 d5'.split())], .8, .5, 9, .5, 4)
    m.ring('bass', 'basspizz', [[a, d, n - 12 if n - 12 > 27 else n, v] for p in (first, mid, last) for a, d, n, v in p['vc'] if a % 1 == 0], 1, .1, 4, 1, 1.2)
    m.level(v1=-20.5, v2=-23, va=-25, vc=-21.5, v1long=-24, v2long=-26, valong=-27, vclong=-25, keys=-20.5, bass=-27)
    m['keys'] = narrow(m['keys'], .55)
    for k, p in dict(v1=-.5, v1long=-.5, v2=.35, v2long=.35, va=.15, valong=.15, vc=.45, vclong=.45, keys=0).items(): m[k] = pan(narrow(m[k], .6), p * .7)
    m['hall'] = wet(m.sum('v1', 'v2', 'va', 'vc', 'v1long', 'v2long', 'valong', 'vclong') + m['keys'] * .55 + m['bass'] * .5, room(1.9, 5000, .018, 22)) * .17; return m, dict(intro=8, outro=136, lean=.45)


def quartet_in_g():
    """The slow movement of a quartet, by Anselm Pottinger, who was in a cupboard at the time. Minuet and trio time: eight bars, eight more, somewhere darker, and home."""
    B = 36; end = B * 3; m = Mix(end, Tempo(62, [(9, 66), (22, 64), (24, 58), (25, 65), (45, 64), (47.5, 54), (48, 66), (60, 69), (70, 62), (71.5, 50), (72, 62), (92, 64), (99, 58), (105, 48), (108, 40)]), 3.)
    a1 = 'b4:1.5! c5:.25 b4:.25 a4:.5 b4:.5 | d5:1.5 b4:.5 g4:1 | c5:1.5! d5:.25 c5:.25 b4:.5 c5:.5 | e5:1 d5:1 r:.5 g5:.5 | g5:1.5! f#5:.25 g5:.25 a5:.5 g5:.5 | f#5:.5 e5:.5 e5:1.5 c5:.5 | b4:1 d5:.5 c5:.5 b4:.5 a4:.5 |'
    v1 = part(a1 + 'a4:1 g4:1 r:1 |' + 'b4:1.5! c5:.25 b4:.25 a4:.5 b4:.5 | d5:1 g5:1! b5:1 | a5:1.5! g5:.25 a5:.25 b5:.5 a5:.5 | g5:.5 f#5:.5 e5:1 r:.5 e5:.5 | a5:1! g5:.5 f#5:.5 e5:.5 d5:.5 | c#5:.5 d5:.5 e5:1.5 g5:.5 | f#5:1 a5:.25 g5:.25 f#5:.25 e5:.25 e5:.75 d5:.25 | d5:2 r:1 |'
              'd5:1! eb5:.5 d5:.5 c5:.5 bb4:.5 | a4:1 bb4:2 | g5:1! ab5:.5 g5:.5 f5:.5 eb5:.5 | d5:1 eb5:2 | c5:.5 eb5:.5 g5:1! f#5:.5 g5:.5 | bb5:1! a5:.5 g5:.5 f#5:.5 eb5:.5 | d5:1.5 eb5:.25 d5:.25 c#5:.5 d5:.5 | d5:1 r:.5 d5:.5 e5:.5 f#5:.5 |'
              'g5:1.5! a5:.25 g5:.25 f#5:.5 g5:.5 | b5:1.5 g5:.5 d5:1 | c5:.5 e5:.5 a5:1! g5:.5 f#5:.5 | e5:1 d5:1 r:.5 g5:.5 | g5:1.5! f#5:.25 g5:.25 a5:.5 g5:.5 | f#5:.5 e5:.5 e5:1.5 c5:.5 | b4:.5 d5:.5 g5:.5 b5:.5 a5:.5 f#5:.5 | g5:2 r:.5 g5:.5 | e5:1.5 c5:.5 g5:.5 e5:.5 | d5:1.5 b4:.5 g5:1 | a4:.5 c5:.5 b4:1 a4:1 | g4:3', 0, .72)
    bass = 'g2 g3 g2 | b2 g2 b2 | a2 f#2 a2 | c3 b2 g2 | e3 c3 a2 | c3 c#3 a2 | d3 d3 d2 | g2 d3 g2 | g2 g3 f#3 | b2 e3 d3 | c#3 a2 c#3 | d3 e3 c#3 | f#3 d3 b2 | g2 e2 a2 | a2 a2 a2 | d3 a2 d2 | g2 bb2 g2 | f#2 g2 d3 | eb3 c3 bb2 | b2 c3 g2 | ab2 g2 c3 | c#3 d3 a2 | bb2 g2 a2 | d3 c3 a2 | g2 g3 g2 | g3 f3 b2 | a2 f#2 a2 | c3 b2 g2 | e3 c3 a2 | c3 c#3 a2 | d3 d3 d2 | g2 b2 b2 | c3 c3 c#3 | d3 d3 e3 | c3 d3 d2 | g2'
    inner = 'g4+d4 g4+d4 f#4+d4 | g4+d4 g4+d4 g4+d4 | f#4+d4 f#4+d4 f#4+d4 | g4+e4 g4+d4 g4+d4 | g4+c4 g4+e4 f#4+c4 | e4+c4 g4+a3 g4+e4 | g4+d4 f#4+d4 f#4+c4 | f#4+c4 d4+b3 d4+b3 | g4+d4 g4+d4 a4+d4 | g4+d4 g4+e4 g4+d4 | g4+e4 g4+e4 g4+e4 | d4+a3 g4+b3 g4+a3 | a4+d4 a4+d4 g4+d4 | g4+e4 g4+b3 g4+c#4 | d4+a3 d4+a3 c#4+g3 | f#4+a3 f#4+a3 f#4+a3 |'\
            'g4+bb3 g4+d4 g4+d4 | c4+a3 d4+bb3 d4+bb3 | c5+g4 c5+eb4 bb4+eb4 | f4+ab4 g4+c4 g4+eb4 | eb4+c4 g4+c4 eb4+c4 | g4+e4 g4+d4 eb4+c4 | g4+d4 g4+bb3 g4+e4 | f#4+a3 a4+f#4 c5+f#4 | b4+d4 b4+d4 a4+c4 | b4+d4 b4+d4 g4+d4 | e4+c4 c5+f#4 a4+d#4 | g4+e4 g4+d4 g4+d4 | g4+c4 g4+e4 f#4+c4 | e4+c4 g4+a3 g4+e4 | g4+d4 f#4+d4 f#4+c4 | d4+b3 d4+b3 f4+d4 | g4+c4 e4+c4 g4+bb3 | g4+b3 g4+d4 b4+d4 | e4+c4 d4+g3 f#4+c4 | d4+b3'
    vc = [[i, 1. if i < 105 else 3, midi(k), .62 + .1 * (i % 3 == 0)] for i, k in enumerate(bass.replace('|', ' ').split())]; pairs = chords(inner); second, viola = [], []
    for i, c in enumerate(pairs):  # the middle two murmur in quavers while the tune is singing, and hold still in the dark part
        for out, k in ((second, 0), (viola, 1)):
            n = midi(c[k])
            if i >= 105: out.append([105, 3, n, .55]); continue
            if 48 <= i < 69: out.append([i, 1, n, .5])
            else: out += [[i, .5, n, .5], [i + .5, .5, n, .42]]
    swell = [(0, .8), (12, .98), (21, .8), (24, .8), (30, 1.12), (45, .85), (48, .74), (54, .95), (63, 1.25), (69, .8), (72, 1.05), (78, 1.2), (92, .95), (99, .8), (108, .6)]; go = lambda p, ms=13: loose(louder(p, swell), ms, .05, 64)
    m.sing('first', 'violin', go(v1), 1, .085, 3.3, slide=.18, up=.05, down=.22, wander=5, swell=.2); m.sing('second', 'violins', go(second), 1, .06, 2.2, up=.06, down=.16, skip=.12); m.sing('viola', 'violas', go(viola), 1, .06, 2.2, up=.07, down=.16, skip=.12); m.sing('cello', 'cellos', go(vc), 1, .07, 2.6, up=.05, down=.2, skip=.1)
    m.level(first=-18.5, second=-26.5, viola=-26.5, cello=-22.5)
    for k, p in dict(first=-.35, second=-.12, viola=.2, cello=.4).items(): m[k] = pan(narrow(m[k], .45), p)
    m['hall'] = wet(m.sum('first', 'second', 'viola', 'cello'), room(2.1, 4600, .02, 23)) * .2; return m, dict(intro=3, outro=99, lean=.4)


def second_staircase_waltz():
    """For the ball at Hatherley in 1891, at which nobody danced. In B flat, with the second beat a little early, as in Vienna."""
    bars_ = 76; end = bars_ * 3; m = Mix(end, Tempo(120, [(6, 126), (12, 140), (15, 168), (57, 170), (60, 150), (63, 172), (108, 174), (110, 150), (114, 170), (156, 176), (160, 130), (163, 172), (208, 180), (216, 184), (222, 170), (228, 120)]), 3.)
    H = ['Bb', 'Bb', 'Bb', 'Bb', 'Bo', 'F7', 'F7', 'F7', 'F7', 'F7', 'F7', 'F7', 'F7', 'F7', 'Bb', 'Bb']; H2 = ['Bb', 'Bb', 'Bb7', 'Bb7', 'Eb', 'Eb', 'Ebm', 'Ebm', 'Bb', 'Bb', 'G7', 'G7', 'C7', 'F7', 'Bb', 'Bb']; HB = ['Gm', 'Gm', 'D7', 'D7', 'D7', 'D7', 'Gm', 'Gm', 'Eb', 'Eb', 'Bb', 'G7', 'C7', 'C7', 'F7', 'F7']
    V = dict(Bb=('bb1', 'f2', 'd4+f4+bb4'), Bo=('b1', 'f2', 'd4+f4+ab4'), F7=('c2', 'f1', 'c4+eb4+a4'), Bb7=('bb1', 'd2', 'd4+f4+ab4'), Eb=('eb2', 'bb1', 'eb4+g4+bb4'), Ebm=('eb2', 'gb2', 'eb4+gb4+bb4'), G7=('g1', 'b1', 'd4+f4+b4'), C7=('c2', 'g1', 'c4+e4+bb4'), Gm=('g1', 'bb1', 'd4+g4+bb4'), D7=('d2', 'f#1', 'c4+f#4+a4'))
    plan = ['Bb', 'Bb', 'F7', 'F7'] + H + H2 + HB + H2[:14] + ['Bb'] * 10; low, chug = [], []
    for b, c in enumerate(plan):
        if b < 4 or b >= bars_ - 2: continue
        lo, alt, up = V[c]; low.append([3 * b, 1, midi(lo if b % 2 == 0 or plan[b - 1] != c else alt), .8]); chug += [[3 * b + o, .5, midi(k), v] for k in up.split('+') for o, v in ((.93, .62), (2, .5))]
    # The tune climbs a staircase, two steps at a time, and slides down the banister.
    t1 = 'f4:1 | bb4:2 bb4:1 | d5:2 bb4:1 | f5:3 | f5:1 g5:1 f5:1 | ab5:2! g5:1 | f5:3 | eb5:3 | r:2 f4:1 | a4:2 a4:1 | c5:2 a4:1 | eb5:3 | eb5:1 f5:1 eb5:1 | g5:2! f5:1 | c5:2 d5:1 | bb4:3 | r:2 f4:1 |'
    t2 = 'bb4:2 bb4:1 | d5:2 f5:1 | ab5:3! | g5:1 f5:1 ab5:1 | g5:3 | bb5:2 g5:1 | gb5:3! | bb5:2 gb5:1 | f5:3 | d5:1 f5:1 bb5:1 | d6:3! | b5:2 d6:1 | c6:2! bb5:1 | a5:1 g5:1 a5:1 | bb5:3 | r:3 |'
    tb = "d5:.9 g5:.9? bb5:1.2 | bb5:.9 a5:.9 g5:1.2 | f#5:.9 a5:.9 c6:1.2 | c6:.9 bb5:.9 a5:1.2 | f#5:.9 a5:.9 d6:1.2! | d6:.9 c6:.9 a5:1.2 | bb5:.9 a5:.9 g5:1.2 | d5:3 | eb5:.9 g5:.9 c6:1.2 | bb5:.9 g5:.9 eb5:1.2 | d5:.9 f5:.9 bb5:1.2 | b5:1 d6:1 b5:1 | c6:3! | g5:1 bb5:1 e5:1 | f5:3! | f5:1 e5:1 eb5:1 |"
    tune = part(t1, 11, .7) + part(t2, 60, .74); mid = part(tb, 108, .62); again_ = part(t2.replace('r:3 |', ''), 156, .82); end_t = part('f5:1 g5:1 a5:1 | bb5:3 | f5:1 g5:1 a5:1 | bb5:2 d6:1 | f6:3! | d6:1 bb5:1 f5:1 | d5:1! r:2 | bb4+d5+f5+bb5:1! r:2 | bb4+d5+f5+bb5:2.5!', 201, .8)
    lead = tune + again_ + end_t; third = [[a, d, n - (12 if n > 79 else 0), v * .8] for a, d, n, v in again_]
    go = lambda p, ms=9: loose(p, ms, .05, 168)
    m.sing('violins', 'violins', go(lead), 1, .08, 3., up=.05, down=.16, skip=.1, slide=.1); m.sing('violins', 'violins', go([[a, d, n - 12, v * .7] for a, d, n, v in lead if n - 12 >= 55]), .8, .08, 2.6, up=.05, down=.16, skip=.1); m.sing('wind', 'oboe', go(mid), 1, .05, 3.2, up=.02, down=.1, swell=.05); m.sing('wind', 'flute', go([[a, d, n + 12 if n < 80 else n, v * .8] for a, d, n, v in mid]), .8, .05, 3, up=.03, down=.1)
    m.sing('flute', 'flute', go([[a, d, n + 12 if n < 82 else n, v * .8] for a, d, n, v in again_] + part('r:1 bb5:.5 d6:.5 f6:.5 d6:.5 | r:1 f5:.5 bb5:.5 d6:.5 f6:.5 | r:3 | r:1 a5:.5 c6:.5 eb6:.5 c6:.5', 24, .5) + part('r:1 c6:.5 eb6:.5 a6:.5 f6:.5 | r:3 | r:1 bb5:.5 d6:.5 f6:.5 bb6:.5', 45, .5)), .8, .05, 3, up=.02, down=.08)
    m.sing('celli', 'cellos', go(third), 1, .09, 2.8, up=.05, down=.2, slide=.12); horns = part('d4+f4:3 | d4+f4:3 | c4+eb4:3 | c4+eb4:3 |', 0, .5) + [[3 * b, 2.9, midi(k), .5] for b, c in enumerate(plan) if 36 <= b < 68 and b % 2 == 0 for k in (V[c][2].split('+')[0], V[c][2].split('+')[1][:-1] + '3')]
    m.sing('horns', 'horn', go(horns, 14), 1, .1, 2.6, up=.05, down=.25); m.ring('low', 'basspizz', go(low, 7), 1, .25, 3.6, 1, 1.6, .1); m.ring('low', 'cellospic', go([[a, d, n + 12, v * .6] for a, d, n, v in low]), .5, .1, 3.2, 1, .6)
    m.ring('chug', 'violaspic', go([e for e in chug if e[2] < 70], 7), 1, .08, 3, 1, .5); m.ring('chug', 'violinspic', go([e for e in chug if e[2] >= 62], 7), .9, .08, 3, 1, .5); m.ring('glock', 'glock', go([[a, d, n + 12 if n < 79 else n, v * .7] for a, d, n, v in again_ + end_t if d >= 1], 6), 1, .3, 4, 1.2, 2.2, .4)
    gliss = lambda b, up=True, n=22, v=.42: [[b + 2.6 * i / n, 3, k, v * (.6 + .5 * i / n)] for i, k in enumerate([x for o in range(2, 8) for x in (12 * o + 12 + s for s in (0, 3, 5, 7, 9))][7:7 + n][::1 if up else -1])]
    m.ring('harp', 'harp', gliss(9) + gliss(57) + gliss(153) + gliss(213, True, 24, .5) + [[a + .04 * i, 2, midi(k), .42] for b, c in enumerate(plan) if 36 <= b < 52 for a in (3 * b,) for i, k in enumerate((V[c][0], *V[c][2].split('+')))], 1, .4, 4, 1.2, 4, .5)
    tri, cym = Recorded('glock').tone(100, int(.6 * SR)), Recorded('cymbal'); m.drum('metal', [eq(tri, ('high', 3000))], [[3 * b, 1, 0, .6] for b in range(52, 68, 2)]); [m.add('metal', cym.named('hit_mp')[0][: int(3 * SR)] * shape(int(min(3 * SR, len(cym.named('hit_mp')[0]))), .002, down=1)[:, None], m.T(3 * b), v) for b, v in ((52, 1.), (68, .8), (71, 1.), (75, .8))]; [m.add('metal', cym.named('cresc')[0], m.T(3 * b) - 2., v) for b, v in ((52, .8), (71, .9))]
    m.level(violins=-18.5, wind=-20.5, flute=-26, celli=-24.5, horns=-27, low=-21.5, chug=-25, glock=-32, harp=-28, metal=-34)
    for k, p in dict(violins=-.35, wind=.1, flute=.15, celli=.4, horns=-.5, low=.3, chug=.1, glock=-.3, harp=-.55).items(): m[k] = pan(narrow(m[k], .55), p)
    m['hall'] = wet(m.sum('violins', 'wind', 'flute', 'celli', 'horns', 'chug', 'glock', 'harp', 'metal') + m['low'] * .5, room(2.3, 4800, .02, 24)) * .19; return m, dict(intro=12, outro=213, lean=.5)


def before_breakfast():
    """Hampstead Heath, Before Breakfast. Edith Marlow, 1911. An oboe that is a lark, a horn that has lost its dog, and a great deal of mist."""
    end = 100; m = Mix(end, Tempo(58, [(8, 60), (24, 62), (39, 60), (40, 64), (52, 68), (60, 66), (66, 58), (72, 60), (88, 54), (96, 46), (100, 40)]), 4.)
    mist = chords('d3+a3+d4+f4+c5 | f2+c4+f4+a4+e5 | bb2+bb3+d4+f4+a4 | c3+g3+c4+e4+d5 | d3+a3+d4+f4+a4 | g2+bb3+d4+f4+a4 | a2+a3+c4+e4+g4 | bb2+f3+bb3+d4+c5 | f2+a3+c4+f4+g4 | c3+g3+c4+e4+g4 | d3+a3+c4+f4+a4 | bb2+f3+bb3+d4+a4 | g2+bb3+d4+f4+bb4 | a2+a3+d4+e4+c5 |'
                  'bb2+f4+bb4+d5+a5 | c3+g4+c5+e5+g5 | a2+g4+c5+f5+a5 | d3+f4+a4+d5+c6 | bb2+f4+bb4+d5+f5 | g2+f4+bb4+d5+g5 | c3+f4+a4+c5+d5 | f2+a3+c4+f4+a4 | bb2+bb3+d4+f4+a4 | g2+bb3+d4+f4+a4 | f2+a3+c4+f4+g4')
    for i, name in ((4, 'violins'), (3, 'violins'), (2, 'violas'), (1, 'violas'), (0, 'cellos')): m.sing('mist' + str(i), name, loose([[4 * b, 4 if b < 24 else 5, midi(c[i]), .5] for b, c in enumerate(mist)], 25, .04, 60), 1, .35, 2., up=.5, down=1.2, skip=.2, swell=.25)
    m.sing('mist0', 'basses' if (KIT / 'basses.npz').exists() else 'cellos', [[4 * b, 4, midi(c[0]) - (12 if midi(c[0]) > 45 else 0), .4] for b, c in enumerate(mist[:24]) if b > 7], .6, .3, 2., up=.4, down=1)
    oboe = part('r:4 | r:1 a4:.5 c5:.5 d5:2 | f5:1.5 e5:.25 d5:.25 c5:1 d5:1 | a4:3 r:1 | r:.5 a4:.5 d5:.5 e5:.5 f5:1 g5:.5 a5:.5 | g5:.5 f5:.5 d5:2 r:1 | c5:1 e5:.5 g5:.5 e5:1 c5:1 | d5:3 r:1 | r:1 c5:.5 f5:.5 g5:1 a5:1 | g5:1.5 e5:.5 c5:2 | r:.5 d5:.5 f5:.5 a5:.5 c6:1.5! a5:.5 | bb5:.5 a5:.5 f5:1 d5:2 |', 0, .62) + part('r:1 a5:1 f5:.5 d5:.5 c5:1 | f5:3 r:1 | r:1 a4:.5 c5:.5 d5:2 | f5:1 d5:1 c5:2 | a4:6', 80, .5)
    m.sing('oboe', 'oboe', loose(oboe, 18, .05, 60), 1, .06, 3.4, up=.03, down=.3, slide=.1, wander=5, swell=.22); m.sing('horn', 'horn', loose(part('c4:1 f4:3 | r:4 | c4:.5 f4:.5 g4:3', 28, .42) + part('a3:1 e4:3', 52, .5) + part('c4:1 f4:2.5 r:.5 | r:4 | c4:.5 f4:.5 c4:3.5', 84, .34), 20, .05, 60), 1, .08, 2.8, up=.05, down=.6)
    big = part('bb4:1 d5:1 f5:1 a5:1 | g5:1.5 e5:.5 c5:1 g5:1 | a5:1 c6:1 f5:1 a5:1 | c6:1.5! a5:.5 f5:1 a5:1 | bb5:1! a5:.5 f5:.5 d5:1 f5:1 | g5:1.5 f5:.5 d5:1 bb4:1 | c5:1.5 d5:.5 f5:2 | a4:3 r:1', 56, .8); m.sing('tune', 'violins', loose(big, 15, .05, 64), 1, .12, 3., up=.08, down=.4, slide=.15, skip=.1); m.sing('tune', 'cellos', loose([[a, d, n - 12, v * .8] for a, d, n, v in big], 18, .05, 64), .6, .12, 2.8, up=.08, down=.4, slide=.12)
    r = np.random.default_rng(12); lark = []  # it goes up in steps, repeats itself, and never once lands
    for b0, n0, k in ((12.5, 86, 12), (29, 88, 14), (45, 86, 18), (50, 91, 22), (89.5, 88, 16), (94.5, 93, 20)):
        a, q = b0, n0
        for j in range(k):
            q = int(np.clip(q + r.choice([-3, -2, 2, 2, 3, 5]), 84, 98)); q = min((x for x in range(84, 100) if x % 12 in (0, 2, 5, 7, 9)), key=lambda x: abs(x - q)); d = r.choice([.125, .125, .125, .25]); lark.append([a, d, q, .5 * np.sin(np.pi * (j + 1) / (k + 1)) + .2]); a += d + (.25 if r.random() < .16 else 0)
    m.sing('lark', 'violin', loose(lark, 6, .1, 60), 1, .03, 2.6, up=.012, down=.12, skip=.12, slide=.3, wander=8); m.ring('harp', 'harp', loose([[4 * b + .09 * i + (0 if b % 2 else 0), 4, midi(k), .4] for b, c in enumerate(mist) if b in (0, 3, 7, 9, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21, 24) for i, k in enumerate(c)] + [[56 + 4 * b + 1 + .5 * i, 2, midi(k) + 12, .3] for b in range(7) for i, k in enumerate([mist[14 + b][j] for j in (1, 2, 3, 4, 3, 2)])], 12, .08, 60), 1, .5, 4, 1.2, 5, .25)
    m.level(oboe=-19.5, horn=-25.5, tune=-19.5, lark=-29, harp=-27, mist0=-24.5, mist1=-27, mist2=-27, mist3=-28, mist4=-28)
    for k, p in dict(oboe=.05, horn=-.45, tune=-.25, lark=.4, harp=-.5, mist0=.3, mist1=.25, mist2=.1, mist3=-.2, mist4=-.4).items(): m[k] = pan(narrow(m[k], .6), p)
    [m.ride(k, [(0, -9), (8, -4), (24, -2.5), (50, -1.5), (58, 2.5), (74, 2.5), (82, -3), (100, -9)]) for k in ('mist0', 'mist1', 'mist2', 'mist3', 'mist4', 'harp')]; m.ride('oboe', [(0, 0), (76, 0), (84, -2), (100, -5)]); m['hall'] = wet(m.sum('mist0', 'mist1', 'mist2', 'mist3', 'mist4', 'oboe', 'tune', 'harp') + m['horn'] * 2 + m['lark'] * 2, room(3.2, 4200, .03, 25)) * .24; return m, dict(intro=5, outro=92, lean=.4)
