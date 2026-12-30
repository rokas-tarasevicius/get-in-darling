"""Foreshore: five things to listen to with your knees in a river. Small bands, close to the microphone, nobody showing off."""
from machines import *

chords = lambda s: [w.split('+') for w in s.replace('|', ' ').split()]


def guitar(note, s, v):
    """Nylon strings and a box: the string from `pluck`, the wood from three gentle bumps."""
    x = pluck(note, s, .35 + .5 * v, .9965, .62); return eq(x, ('high', 70), ('peak', 112, 2, 4), ('peak', 215, 2.2, 3), ('peak', 430, 2, 2), ('low', 5200, .6)) + .05 * v * eq(noise(len(x)), ('band', 1900, 1.2)) * fall(clock(len(x)), .004)


def toy(note, s, v):
    """A toy piano: small steel rods, and a clonk."""
    f, t = hz(note), clock(1.1 * SR); return (.8 * np.sin(TAU * f * t) * fall(t, .34) + .5 * np.sin(TAU * f * 2.92 * t + 1) * fall(t, .13) + .22 * np.sin(TAU * f * 5.71 * t) * fall(t, .05) + .3 * np.sin(TAU * 310 * t) * fall(t, .012)) * shape(len(t), .001, down=.1)


def snap():
    """Fingers. Two clicks of a wet stone would do as well."""
    t = clock(.12 * SR); return eq(noise(len(t)) * (fall(t, .004) + .5 * np.where(t > .011, fall(t - .011, .012), 0)), ('band', 2300, 1.6)) * 3.2


def pebbles(n, how_many, seed=4, lo=1500, hi=5200):
    """Bits of plate and clay pipe, turned over in a palm."""
    r, out = np.random.default_rng(seed), np.zeros((n, 2))
    for _ in range(how_many):
        i, f, l = r.integers(0, max(1, n - 3000)), r.uniform(lo, hi), 2400; t = clock(l); x = (np.sin(TAU * f * t) + .5 * np.sin(TAU * f * r.uniform(1.4, 1.9) * t)) * fall(t, r.uniform(.002, .009)) * r.uniform(.1, 1) ** 2; p = r.random(); m = min(l, n - i); out[i:i + m] += (x[:, None] * np.array([1 - p, p]))[:m]
    return out


def low_water():
    """In D. A guitar finds a pattern and keeps it, and a clarinet comes down the steps."""
    end = 132; m = Mix(end, Tempo(82, [(4, 84), (60, 84), (64, 80), (66, 85), (112, 85), (124, 78), (130, 62), (132, 50)]), 3.); go = lambda p, ms=11, k=.07: loose(p, ms, k, 84)
    A = ['d3+a3+d4+f#4', 'c#3+a3+e4+a4', 'b2+a3+d4+f#4', 'g2+g3+b3+d4', 'f#2+a3+d4+f#4', 'g2+g3+b3+d4', 'a2+a3+d4+e4', 'a2+a3+c#4+e4']; A2 = A[:6] + ['a2+a3+c#4+e4', 'd3+a3+d4+f#4']; B = ['e3+g3+b3+e4', 'g2+g3+b3+d4', 'f#2+a3+d4+f#4', 'a2+a3+c#4+e4', 'b2+f#3+b3+d4', 'g2+g3+b3+d4', 'e3+g3+b3+e4', 'a2+a3+d4+e4']
    plan = [A[0], A[0], A[3], A[0]] + A + A2 + B + A[:4] + ['d3+a3+d4+f#4']; pick, low = [], []
    for b, c in enumerate(plan):
        n = [midi(x) for x in c.split('+')]
        if b < 32: pick += [[4 * b + o, min(2.2, 4 - o) if i else 3.6, n[k], v] for i, (o, k, v) in enumerate(((0, 0, .72), (1, 2, .48), (1.5, 3, .55), (2, 1, .6), (2.5, 2, .45), (3, 3, .55), (3.5, 2, .42)))]
        else: pick += [[4 * b + .1 * i, 5, k, .55] for i, k in enumerate(n)]
        if b >= 4: low += [[4 * b, 1.8, n[0] - (12 if n[0] > 45 else 0), .7], [4 * b + 2.5, .9, n[1] - 12 if b % 2 else n[0] - (12 if n[0] > 45 else 0), .5]] if b < 32 else [[4 * b, 4, n[0] - 12, .6]]
    m.struck('guitar', guitar, go(pick), .5, 1.2)
    a1 = "r:.5 a4:.5 d5:1 e5:.5 f#5:1.5 | e5:1 c#5:.5 a4:2 r:.5 | d5:1 c#5:.5 b4:.5 a4:1 f#4:1 | g4:3 a4:.5 b4:.5 | a4:1.5 b4:.5 d5:1 f#5:1 | g5:1.5 f#5:.5 d5:1 b4:1 | d5:1 e5:3 | c#5:1 e5:2 r:1 |"; a2 = "r:.5 a4:.5 d5:1 e5:.5 f#5:1 a5:.5 | e5:1 c#5:.5 a4:2 r:.5 | b4:.5 c#5:.5 d5:1 f#5:1 e5:.5 d5:.5 | b4:3 d5:1 | a5:1.5 g5:.5 f#5:1 e5:1 | d5:1.5 e5:.5 f#5:1 g5:1 | e5:1.5 d5:.5 c#5:1 e5:1 | d5:3 r:1 |"
    b1 = "g5:2 b5:1 a5:.5 g5:.5 | d5:3 e5:1 | f#5:1.5 e5:.5 d5:1 a4:1 | c#5:3 r:1 | d5:1 f#5:1 b5:1.5 a5:.5 | g5:1.5 f#5:.5 d5:1 b4:1 | g4:.5 b4:.5 e5:1 g5:1 f#5:.5 e5:.5 | e5:2 d5:1 e5:1 |"; a3 = "r:.5 a4:.5 d5:1 e5:.5 f#5:1.5 | e5:1 c#5:.5 a4:2 r:.5 | d5:1 c#5:.5 b4:.5 a4:1 f#4:1 | g4:2 a4:1 e4:1 | d4:6"
    m.sing('clarinet', 'clarinet', go(part(a1 + a2, 16, .62) + part("b4:4 | b4:3 c#5:1 | a4:4 | a4:4 | f#4:4 | g4:4 | g4:2 b4:2 | a4:4", 80, .42) + part(a3, 112, .56), 16, .05), 1, .06, 3.2, up=.03, down=.25, slide=.12, wander=5, swell=.18)
    m.sing('recorder', 'recorder', go(part(b1, 80, .62), 16, .05), 1, .06, 3., up=.02, down=.25, slide=.1, wander=6); m.sing('cello', 'cellos', go(part("f#4:4 | e4:4 | d4:4 | d4:4 | d4:2 f#4:2 | b3:2 d4:2 | c#4:2 e4:2 | f#4:3 r:1", 48, .5) + part('e3:4 | d3:4 | d3:4 | e3:4 | f#3:4 | d3:4 | e3:4 | e3:4', 80, .42), 20, .05), 1, .14, 2.6, up=.12, down=.4, slide=.1)
    for n, v in (('a3', .4), ('e4', .3), ('a4', .3)): m.sing('harmonium', 'melodica', [[8 + 8 * i, 8, midi(n), v] for i in range(15)], 1, .5, 1.6, up=.8, down=1.5, skip=.3, wander=6)
    m.ring('bass', 'basspizz', go(low), 1, .3, 3.4, 1.1, 3, .1); m.ring('harp', 'folkharp', go([[4 * b + .5 * i + 1, 2.9 - .5 * i, midi(k) + 12, .4] for b in range(20, 28) for i, k in enumerate((plan[b].split('+')[1:] + plan[b].split('+')[2:3]))]), 1, .4, 4, 1.2, 4, .1)
    box = Recorded('cajon'); m.drum('box', box.named('hit1_mp'), go([[4 * b, 1, 0, .6] for b in range(12, 32)]), .8); m.drum('box', box.named('hit3_p'), go([[4 * b + o, 1, 0, v] for b in range(12, 32) for o, v in ((1, .5), (2.5, .3), (3, .55))]), .8); m.drum('shake', Recorded('shaker').named('Low'), go([[4 * b + .5 * i, 1, 0, .5 + .25 * (i % 2)] for b in range(8, 32) for i in range(8)]), .8)
    m.level(guitar=-20, clarinet=-20, recorder=-21.5, cello=-26, harmonium=-33, bass=-22.5, harp=-28, box=-27, shake=-37)
    for k, p in dict(guitar=-.2, clarinet=.15, recorder=.1, cello=.35, bass=0, harp=-.45, box=.1, shake=.4).items(): m[k] = pan(narrow(m[k], .6), p)
    m['room'] = wet(m.sum('clarinet', 'recorder', 'cello', 'harp') + m['guitar'] * .7 + m['box'], room(1.1, 5200, .01, 31)) * .16; [m.ride(k, [(0, 0), (127, 0), (131, -9), (133, -22)]) for k in list(m.stems)]; return m, dict(intro=16, outro=120, lean=.5)


def clay_pipe():
    """A waltz with a limp: the phrases are seven bars long, because the eighth one is missing."""
    G = ['g2+g3+b3+d4', 'c3+g3+c4+e4', 'b2+g3+b3+d4', 'e3+g3+b3+e4', 'a2+a3+c4+e4', 'd3+a3+c4+f#4', 'g2+g3+b3+d4']; E = ['e3+g3+b3+e4', 'd#3+a3+b3+f#4', 'e3+g3+b3+e4', 'd3+g3+b3+e4', 'c3+g3+c4+e4', 'b2+g3+b3+d4', 'a2+g3+c#4+e4', 'd3+a3+c4+f#4']; C = ['c3+g3+c4+eb4', 'g2+g3+b3+d4', 'ab2+ab3+c4+eb4', 'g2+g3+b3+d4', 'eb3+g3+bb3+eb4', 'bb2+f3+bb3+d4', 'a2+g3+c4+eb4', 'd3+a3+c4+f#4']
    plan = ['g2+g3+b3+d4', 'g2+g3+b3+d4'] + G + G + E + G + C + G + ['g2+g3+b3+d4', 'g2+g3+b3+d4']; end = 3 * len(plan); m = Mix(end, Tempo(104, [(6, 106), (46, 104), (48, 96), (49, 108), (72, 100), (73, 108), (93, 98), (95, 86), (96, 90), (117, 84), (120, 70), (121, 106), (140, 96), (144, 70), (147, 60)]), 3.); go = lambda p, ms=10, k=.09: loose(p, ms, k, 104)
    a = 'd5:1 g5:1 b5:1 | a5:.5 g5:.5 e5:1 g5:1 | d5:1 b4:1 d5:1 | e5:2 r:1 | c5:1 e5:1 a5:1 | g5:.5 f#5:.5 e5:1 f#5:1 | g5:2 r:1 |'; b = 'b5:1.5 a5:.5 g5:1 | f#5:1 g5:1 a5:1 | b5:1 e5:2 | r:1 e5:.5 f#5:.5 g5:1 | c6:1.5 b5:.5 a5:1 | b5:1 a5:1 g5:1 | a5:1 d5:2 | r:3 |'; c = 'g5:2 eb5:1 | d5:3 | g5:1 ab5:1 c6:1 | b5:3 | bb5:2 g5:1 | f5:1 d5:1 bb4:1 | c5:1 eb5:1 g5:1 | f#5:3 |'
    at = lambda i: 3 * i; m.struck('toy', toy, go(part(a, at(2), .7) + part(a, at(9), .75) + part(b, at(16), .7) + part(a, at(24), .75) + part(a, at(39), .62) + part('d5:1 g5:1 b5:1 | g5:3!', at(46), .55)), .6)
    m.ring('glock', 'glock', go(part(a, at(9), .45, 12) + part(a, at(39), .5, 12) + part('r:2 b5:1 | r:3 | r:2 e6:1 | r:3 | r:2 a5:1', at(18), .4, 12)), 1, .4, 4, 1.2, 2.5, .3); m.sing('recorder', 'recorder', go(part(c, at(31), .6), 18, .05), 1, .07, 3, up=.02, down=.3, slide=.12, wander=7)
    m.ring('fagott', 'bassoonstac', go([[at(i), .8, midi(p.split('+')[0]), .75] for i, p in enumerate(plan) if (i > 8 and not 31 <= i < 39) or i > 45] + [[at(i) + 2, .5, midi(p.split('+')[0]) + (7 if i % 2 else 4), .5] for i, p in enumerate(plan) if 15 < i < 24 and i % 2]), 1, .05, 3.6, 1, .7)
    uke = [[at(i) + o + .018 * j, .7 if o else 1.2, midi(k) + 12, v * (1 - .06 * j)] for i, p in enumerate(plan) for o, v in ((0, .3), (1, .6), (2, .5)) for j, k in enumerate(p.split('+')[1:])]; m.struck('uke', lambda n, d, v: eq(pluck(n, min(1.2, d + .35), v, .985, .5), ('high', 190), ('peak', 620, 1.4, 4), ('low', 6500)), go([e for e in uke if e[0] < at(31) or e[0] >= at(39)]), .5, 1.2)
    m.ring('pizz', 'cellopizz', go([[at(i), 1, midi(p.split('+')[0]), .6] for i, p in enumerate(plan) if i > 1]), 1, .3, 3.4, 1.1, 1.6, .1); m.ring('pizz', 'violinpizz', go([[at(i) + o, .5, midi(k), v] for i, p in enumerate(plan) if i > 15 for o, v in ((1, .5), (2, .42)) for k in p.split('+')[2:]]), .8, .2, 3.4, 1.1, 1, .1)
    m.ring('harp', 'folkharp', go([[at(i) + .5 * j, 2.9 - .5 * j, midi(k) + 12, .42] for i, p in enumerate(plan) if 31 <= i < 39 for j, k in enumerate([p.split('+')[z] for z in (0, 1, 2, 3, 2, 1)])]), 1, .35, 4, 1.2, 4, .05); m.sing('hush', 'violas', go([[at(i), 3, midi(p.split('+')[2]), .4] for i, p in enumerate(plan) if 31 <= i < 39], 25), 1, .3, 2, up=.3, down=.7, skip=.2)
    wb = Recorded('woodblock'); m.drum('tick', wb.takes[:2], go([[at(i) + o, 1, 0, v] for i in [*range(9, 31), *range(39, 46)] for o, v in ((1, .5), (2, .35))]), .7); m.drum('tick', Recorded('tambourine').takes[:1], go([[at(i) + 2, 1, 0, .4] for i in range(16, 24)]), .4); m['box'] = pebbles(m.n, 260, 6)
    m.level(toy=-19.5, glock=-31, recorder=-20.5, fagott=-24.5, uke=-24, pizz=-24.5, harp=-26, hush=-29, tick=-34, box=-43)
    for k, p in dict(toy=-.1, glock=.35, recorder=.05, fagott=-.35, uke=.3, pizz=-.15, harp=-.4, hush=.3, tick=.45).items(): m[k] = pan(narrow(m[k], .6), p)
    m['room'] = wet(m.sum('toy', 'glock', 'recorder', 'fagott', 'pizz', 'uke', 'tick', 'harp', 'hush'), room(.8, 5600, .007, 32)) * .17; return m, dict(intro=6, outro=at(46), lean=.5)


def queenhithe():
    """An air in the old style, twice through: once for whoever lost it and once for whoever found it."""
    end = 107; m = Mix(end, Tempo(66, [(6, 70), (17, 66), (18, 70), (29, 68), (41, 60), (43, 70), (54, 60), (56, 72), (80, 72), (92, 66), (100, 58), (107, 40)]), 3.5); go = lambda p, ms=20: loose(p, ms, .06, 70)
    air = 'e4:1 | a4:2 b4:1 | c5:1.5 b4:.5 a4:1 | b4:1 g4:1 e4:1 | a4:2 e4:1 | a4:2 b4:1 | c5:1 d5:1 e5:1 | d5:1.5 c5:.5 b4:1 | c5:2 e5:1 | g5:2! f#5:1 | e5:1.5 d5:.5 b4:1 | d5:1 c5:.5 b4:.5 g4:1 | a4:1 b4:1 c5:1 | d5:1 b4:1 g4:1 | c5:1 a4:1 e4:1 | g4:1.5 a4:.5 b4:.5 g4:.5 | a4:2 |'
    orn = 'e4:1 | a4:1.75 a4:.125 b4:.125 b4:1 | c5:1.25 d5:.125 c5:.125 b4:.5 a4:1 | b4:1 g4:.75 f#4:.25 e4:1 | a4:2 e4:1 | a4:1.5 g4:.25 a4:.25 b4:1 | c5:1 d5:.75 c5:.125 d5:.125 e5:1 | d5:1.25 e5:.125 d5:.125 c5:.5 b4:1 | c5:2 e5:1 | g5:1.75! a5:.125 g5:.125 f#5:1 | e5:1.25 f#5:.125 e5:.125 d5:.5 b4:1 | d5:1 c5:.5 b4:.5 g4:1 | a4:1 b4:1 c5:1 | d5:1 b4:.75 a4:.25 g4:1 | c5:1 a4:1 e4:1 | g4:1.5 a4:.5 b4:.5 g4:.5 | a4:4 |'
    low = 'a2 a2 e3 a2 a2 c3 g2 c3 c3 e3 g2 a2 g2 a2 e3 a2'.split(); h = ['a3+c4+e4', 'a3+c4+e4', 'g3+b3+e4', 'a3+c4+e4', 'a3+c4+e4', 'g3+c4+e4', 'g3+b3+d4', 'g3+c4+e4', 'g3+c4+e4', 'g3+b3+e4', 'g3+b3+d4', 'a3+c4+e4', 'g3+b3+d4', 'a3+c4+e4', 'g3+b3+e4', 'a3+c4+e4']
    m.sing('fiddle', 'violin', go(part(air, 5, .62) + part(orn, 53, .66)), 1, .07, 3.1, slide=.3, up=.045, down=.35, wander=6, swell=.22)
    m.sing('concertina', 'melodica', go([[a + 48, d, max(q for k in h[int(max(0, a - 6)) // 3 % 16].split('+') for q in (midi(k), midi(k) + 12) if q <= n - 3), v * .75] for a, d, n, v in part(air, 5, .62)]), 1, .04, 2.6, up=.03, down=.2, skip=.1, wander=5); m.sing('concertina', 'melodica', go([[54 + 3 * i, 3, midi(k), .34] for i, c in enumerate(h) for k in c.split('+')], 25), .6, .12, 1.8, up=.08, down=.4, skip=.15)
    m.sing('whistle', 'recorder', go(part('e5:3 | e5:2 d5:1 | e5:3 | r:3 | e5:3 | g5:2 e5:1 | g5:3 | e5:3', 78, .5)), 1, .08, 2.8, up=.04, down=.5, slide=.2, wander=7)
    m.sing('drone', 'cellos', go([[3 * i, 3.0, midi('a2'), .5] for i in range(2)] + [[6 + 3 * i, 3 if i < 31 else 6, midi(low[i % 16]), .5] for i in range(32)], 25), 1, .3, 2.2, up=.35, down=1., skip=.2); m.sing('drone', 'violas', go([[3 * i, 3, midi('e3'), .36] for i in range(2)] + [[6 + 3 * i, 3 if i < 31 else 6, midi(('e3', 'g3', 'd3')[(0 if low[i % 16] == 'a2' else 1 if low[i % 16] in ('c3', 'e3') else 2)]), .36] for i in range(32)], 25), .7, .3, 2., up=.35, down=1., skip=.2)
    m.ring('harp', 'folkharp', go([[6 + 3 * i + .62 * j, 2.95 - .62 * j, midi(k), .42] for i in range(32) if i > 7 for j, k in enumerate([low[i % 16], *h[i % 16].split('+')])] + [[102 + .22 * j, 6, midi(k), .4] for j, k in enumerate(('a2', 'e3', 'a3', 'c4', 'e4', 'a4', 'e5'))]), 1, .4, 3.8, 1.2, 5, .08)
    m.level(fiddle=-18.5, concertina=-25, whistle=-26, drone=-25, harp=-25)
    for k, p in dict(fiddle=-.15, concertina=.35, whistle=-.3, drone=0, harp=.2).items(): m[k] = pan(narrow(m[k], .55), p)
    m['room'] = wet(m.sum('fiddle', 'concertina', 'whistle', 'harp') + m['drone'] * .6, room(2.2, 4600, .02, 33)) * .22; return m, dict(intro=6, outro=101, lean=.4)


def tundes_tune():
    """He made it on his phone, on the bus, out of a kalimba, his uncle's kora and a bag of broken plates."""
    m = Mix(144, 88, 2.5); T, n = m.T, m.n; s = lambda p: swing(p, .22); go = lambda p, ms=6: loose(s(p), ms, .1, 88)
    ch = [('f2', 'f3+a3+c4+e4'), ('e2', 'g3+c4+e4+g4'), ('a1', 'a3+c4+e4+g4'), ('g1', 'g3+b3+d4+a4'), ('f2', 'f3+a3+c4+e4'), ('e2', 'g3+b3+d4+e4'), ('d2', 'f3+a3+c4+e4'), ('g1', 'g3+c4+d4+a4')]
    k1 = part('c5:.5 e5:.5 g5:.5 e5:.25 c5:.75 e5:.5 d5:.5 c5:.5 | a4:.5 c5:.5 e5:.5 c5:.25 g4:.75 c5:.5 d5:.5 g4:.5 |', 0, .62); k2 = part('r:.25 g4:.5 r:.5 a4:.5 r:.5 g4:.5 r:.25 a4:.5 r:.5 | r:.25 e4:.5 r:.5 g4:.5 r:.5 a4:.5 r:.25 g4:.5 r:.5', 0, .45)
    m.ring('kalimba', 'kalimba', go([e for i in range(18) if i != 10 for e in move(k1, 8 * i)] + [e for i in range(2, 17) if i != 10 for e in move(k2, 8 * i)]), 1, .3, 4.4, 1.2, 2.2, .35)
    hook = part('g5:.75 e5:.75 c5:.5 d5:.75 e5:1.25 | g5:.75 a5:.75 g5:.5 e5:2 | c6:.75 b5:.75 g5:.5 a5:.75 e5:1.25 | d5:.75 e5:.75 g5:.5 d5:2 |', 0, .72); hook2 = part('g5:.75 e5:.75 c5:.5 d5:.75 e5:1.25 | g5:.75 a5:.75 c6:.5 b5:.75 g5:1.25 | a5:.5 g5:.5 e5:.5 c5:.5 d5:.5 e5:.5 g5:1 | a5:.75 g5:.75 d5:.5 c5:2 |', 0, .72)
    run = lambda at, top='c6', k=14: [[at + .125 * i, 1.2, x, .5 - .012 * i] for i, x in enumerate(sorted([o * 12 + q for o in range(4, 8) for q in (0, 2, 4, 7, 9) if o * 12 + q <= midi(top)])[::-1][:k])]
    kora = [e for b, q in ((8, hook), (12, hook2), (24, hook), (28, hook2)) for e in move(q, 4 * b)] + [[a, d, x - 12, v * .5] for b, q in ((24, hook), (28, hook2)) for a, d, x, v in move(q, 4 * b)] + run(30) + run(62, 'e6') + run(94, 'e6', 16) + run(110) + run(126, 'g6', 18) + [[4 * b + .75 * i, 1.6, midi(k) + 12, .5] for b in (16, 17, 18, 19, 20, 21, 22, 23) for i, k in enumerate((ch[b % 8][1].split('+') + ch[b % 8][1].split('+')[1:2]))]
    m.ring('kora', 'folkharp', loose(kora, 7, .1, 88), 1, .3, 5, 1.2, 3, .25)
    kk = eq(kick(52, 95, .22, .25, 1.4), ('low', 3500)); on = [*range(4, 20), *range(22, 34)]; m.drum('kick', kk, go([e for b in on for e in hits('X..x..o...X.....' if b % 2 == 0 else 'X..x....o.X..o..', 4 * b)])); m.drum('snap', [snap(), snap()], go([e for b in on for e in hits('....X.......X...', 4 * b)])); m.drum('snap', Recorded('claps').named('Clap_rr'), go([e for b in on if b > 7 for e in hits('....x.......x...', 4 * b)]), .5)
    m.drum('shake', Recorded('shaker').named('Low', 'Double'), go([e for b in on if b > 5 for e in hits('o-x-o-x-o-x-o-xo', 4 * b)]), .8); m['plates'] = pebbles(n, 900, 8); r = np.random.default_rng(3); [m.add('plates2', pebbles(int(.12 * SR), 5, int(r.integers(1e6)), 2400, 6800), T(swing([[4 * b + o]], .22)[0][0]), 1.) for b in on for o in ((1.75, 3.25) if b % 2 else (.75, 2.75))]
    bl = [e for b in on for r_ in (ch[b % 8][0],) for e in part(f'{r_}:.6! r:.15 {r_}:.5 r:1 {r_}:.25? {r_}:.75 r:.75', 4 * b)]; m['bass'] = wide(sub(s(bl), T, n, .3, .03, 1.3))
    for b in range(2, 35): [m.add('pad', pad(midi(k), T(4), .5, 1100, .6, 1.2), T(4 * b), .14) for k in ch[b % 8][1].split('+')]
    m.level(kalimba=-20, kora=-20.5, kick=-23, snap=-29, shake=-36, plates=-41, plates2=-35, bass=-21.5, pad=-28); m['kalimba'] = pan(narrow(eq(m['kalimba'], ('peak', 540, .9, -4.5), ('peak', 3200, .8, 4)), .8), -.15); m['kora'] = pan(narrow(m['kora'], .8), .15); m.ride('pad', [(0, -12), (16, 0), (128, 0), (140, -14)])
    m['room'] = wet(m['kora'] + m['kalimba'] * .7 + m['snap'] + m['plates2'], room(1.3, 5600, .01, 34)) * .15 + echo(m['kora'] * .5 + m['snap'] * .25, T(.75), .38, 2800) * .35; m['pad'] = squeeze(m['pad'], -34, 3, .004, .14, m['kick'], 4); return m, dict(intro=16, outro=132, lean=.55)


def what_the_river_gave_back():
    """In E flat. A piano with the felt down, and a ship a long way off."""
    end = 96; m = Mix(end, Tempo(58, [(6, 62), (30, 63), (32, 56), (34, 64), (48, 68), (60, 68), (64, 58), (66, 62), (80, 58), (90, 48), (96, 36)]), 4.); go = lambda p, ms=14: loose(p, ms, .07, 62)
    ch = chords('eb2+bb2+g3+eb4 | c2+g2+eb3+bb3 | ab1+eb2+c3+g3 | bb1+f2+eb3+f3 | g1+eb2+bb2+g3 | ab1+eb2+c3+eb3 | f1+c2+ab2+eb3 | bb1+f2+d3+ab3 |' 'eb2+bb2+g3+eb4 | c2+g2+eb3+bb3 | ab1+eb2+c3+g3 | bb1+f2+eb3+f3 | g1+eb2+bb2+g3 | ab1+eb2+c3+eb3 | bb1+f2+d3+ab3 | eb2+bb2+g3+bb3 |' 'c2+g2+eb3+g3 | g1+d2+bb2+f3 | ab1+eb2+c3+eb3 | eb2+bb2+g3+bb3 | f1+c2+ab2+eb3 | bb1+f2+d3+ab3 | ab1+eb2+c3+g3 | eb2+bb2+g3+eb4')
    order = [*range(8), *range(16, 22), 6, 7, *range(8, 16)]; plan = [ch[i] for i in order] + [ch[22], ch[23]]; plan = plan[:23] + [ch[23]]
    left = [[4 * b + o, 4 - o, midi(c[k]), v] for b, c in enumerate(plan) if b < 23 for o, k, v in ((0, 0, .55), (.5, 1, .4), (1, 2, .45), (1.5, 3, .4), (2, 2, .42), (2.5, 1, .36), (3, 3, .4), (3.5, 2, .34))] + [[92 + .3 * i, 6, midi(k), .4] for i, k in enumerate(('eb2', 'bb2', 'g3', 'bb3', 'eb4'))]
    a = 'bb4:1 eb5:1 f5:1 g5:1 | g5:1.5 f5:.5 eb5:2 | c5:1 eb5:1 g5:1 bb5:1 | bb5:1 ab5:.5 g5:.5 f5:2 | bb4:1 eb5:1 f5:1 g5:1 | c6:1.5 bb5:.5 g5:1 eb5:1 | ab5:1 g5:.5 f5:.5 eb5:1 c5:1 | d5:1 f5:2 r:1 |'; b = 'g5:1.5 ab5:.5 g5:1 eb5:1 | f5:1.5 g5:.5 d5:2 | eb5:1 g5:1 c6:1.5! bb5:.5 | bb5:1 g5:1 eb5:2 | c5:1 eb5:1 ab5:1 c6:1 | bb5:1.5 ab5:.5 f5:1 d5:1 | eb5:1 c5:.5 eb5:.5 ab5:1 g5:.5 f5:.5 | f5:3 r:1 |'
    c = 'bb4:1 eb5:1 f5:1 g5:1 | g5:1.5 f5:.5 eb5:2 | c5:1 eb5:1 g5:1 bb5:1 | bb5:1 ab5:.5 g5:.5 f5:2 | bb4:1 eb5:1 f5:1 g5:1 | c6:1 bb5:1 ab5:.5 g5:.5 eb5:1 | f5:1.5 g5:.5 d5:1 f5:1 | eb5:4 |'
    m.ring('left', 'piano', go(left), 1, .4, 3.4, 1.3, 7, .2); m.ring('right', 'piano', go(part(a, 0, .58) + part(b, 32, .66) + part(c, 64, .56)), 1, .5, 3.7, 1.35, 7, .4)
    for i, name in ((3, 'violins'), (2, 'violas'), (1, 'violas'), (0, 'cellos')): m.sing('strings', name, go([[4 * b, 4, midi(c_[i]) + (12 if i else 12 if midi(c_[i]) < 36 else 0), .45] for b, c_ in enumerate(plan) if b >= 8], 25), 1, .4, 2.2, up=.5, down=1.6, skip=.2, swell=.3)
    m.sing('tune', 'violins', go(part(b, 32, .7) + part('g4:4 | g4:2 eb4:2 | eb4:4 | f4:4 | g4:4 | ab4:2 eb4:2 | f4:4 | g4:6', 64, .5), 18), 1, .12, 2.8, up=.08, down=.6, slide=.15); m.sing('tune', 'cellos', go(part(b, 32, .6, -12), 20), .8, .12, 2.8, up=.08, down=.6, slide=.12)
    ship = part('eb3+bb3:4 | r:4 | ab2+eb3:4 | bb2+f3:4', 48, .5) + part('r:4 | c3+g3:4 | ab2+eb3:4 | r:4', 16, .4) + part('eb3+bb3:4 | r:4 | ab2+eb3:4 | bb2+eb3:4 | r:4 | ab2+eb3:4 | bb2+f3:4 | eb3+bb3:7', 64, .44); m.sing('ship', 'horn', go(ship, 30), 1, .2, 2., up=.25, down=1.4, skip=.1)
    m.level(left=-25, right=-19.5, strings=-24.5, tune=-23.5, ship=-27.5)
    for k, p in dict(left=-.12, right=.1, strings=0, tune=-.25, ship=.4).items(): m[k] = pan(narrow(m[k], .55), p)
    m.ride('tune', [(32, -7), (42, 0), (96, 0)]); m.ride('strings', [(28, -14), (36, -2), (48, 1), (62, 0), (68, -5), (84, -3), (96, -8)]); m['room'] = wet(m['right'] * .8 + m['left'] * .5 + m['strings'] + m['tune'] + m['ship'] * 2, room(2.8, 4000, .025, 35)) * .22; return m, dict(intro=0, outro=88, lean=.4)
