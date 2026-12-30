"""The five stations, in a few seconds each. Somebody talks over the end of them; `speak` is the beat they may start on."""
from machines import *
from foreshore import guitar, toy
from fullbeam import kitman

split = lambda c: [midi(x) for x in c.split('+')]


def sting_fullbeam():
    """Full BEAM! Ninety-seven point SEVEN. All brass, no doubt."""
    m = Mix(11, 126, 1.6); T = m.T; hit = lambda b, lo, hi, v=.95, d=.4: (m.ring('low', 'bones', [[b, d, x, v] for x in split(lo)], 1, .06, 5, 1, .7), m.ring('high', 'trumpetstac', [[b, d, x, v] for x in split(hi)], 1, .06, 5, 1, .7))
    hit(0, 'g3+d4', 'b4+d5+g5', .85); hit(.75, 'c4+e4', 'c5+g5+c6', 1., .7); [hit(b, lo, hi, .8, .25) for b, lo, hi in ((3, 'g3+d4', 'g4+b4+d5'), (3.5, 'g3+d4', 'g4+b4+d5'), (4, 'a3+e4', 'a4+c5+e5'), (4.5, 'b3+f4', 'b4+d5+f5'), (5, 'c4+e4', 'c5+e5+g5'))]; hit(5.75, 'a3+f#4', 'd5+f#5+a5', .95, .3); hit(6.5, 'g3+d4', 'd5+g5+b5', 1., .8)
    m.sing('hold', 'trombone', [[.75, 2, midi(k), .8] for k in ('c3', 'g3', 'e4')] + [[6.5, 4, midi(k), .85] for k in ('g2', 'd3', 'b3', 'e4')], 1, .05, 3.4, up=.02, down=.7); m.sing('hold', 'muted', [[6.5, 4, midi(k), .8] for k in ('b4', 'd5', 'a5')], .8, .05, 4, up=.02, down=.7)
    bs = part('g1:.6 r:.15 c2:1.6! r:.65 g2:.4 r:.1 g2:.4 r:.1 a2:.4 r:.1 b2:.4 r:.1 c3:.5 r:.25 d2:.6 r:.15 g1:3.5!'); m['bass'] = wide(sub(bs, T, m.n, .8, .01, 1.9)); m.ring('vibes', 'vibes', [[1.6 + .11 * i, 1.4, k, .6] for i, k in enumerate(split('c5+e5+g5+b5+d6+e6'))] + [[6.9 + .1 * i, 3, k, .55] for i, k in enumerate(split('g4+b4+d5+e5+a5+b5+d6'))], 1, .5, 5, 1.2, 3, .3)
    play, done = kitman(m); play('K', 'x..X..........x.x.x.x..x..X.....', 0, 1, 1., 8); play('S', '..........x.X...........x...X...', 0, 1, .9, 8); play('H', '....x.x.x...x.x.x.x.x...........', 0, 1, .9, 8); [m.add('drums.C', Recorded('cymbal').named('stick_f1')[0], T(b), v) for b, v in ((.75, .45), (6.5, .6))]; done(-19, 1.3)
    m.level(low=-20.5, high=-19, hold=-23, bass=-21, vibes=-26); m['room'] = wet(m['low'] + m['high'] + m['hold'] + m['vibes'], room(1.3, 5600, .012, 61)) * .2; [m.ride(k, [(0, 0), (7, 0), (11, -13)]) for k in list(m.stems)]; return m, dict(speak=6.9, lean=.5)


def sting_smallhours():
    """The... Small... Hours. Three notes, and then he sighs."""
    m = Mix(9, Tempo(72, [(4, 68), (9, 52)]), 2.6); T = m.T; m.struck('keys', rhodes, [[a + .03 * i, d, k, v] for a, d, c, v in ((0, 3.9, 'eb2+bb2+g3+d4+f4', .55), (4, 1.95, 'ab2+eb3+g3+c4+d4', .5), (6, 4.5, 'eb2+bb2+f3+g3+c4', .45)) for i, k in enumerate(split(c))], .35)
    m.ring('vibes', 'vibes', [[.5, 1, midi('bb4'), .6], [1.5, 1.2, midi('g5'), .7], [2.75, 3, midi('f5'), .62], [6.5, 1, midi('d5'), .4], [7, 3, midi('bb5'), .36]], 1, .8, 4.8, 1.2, 4, .6)
    for a, d, c in ((.5, 1, 'g4+bb4+eb5'), (1.5, 1.2, 'bb4+d5+g5'), (2.75, 3., 'g4+c5+f5')): [m.add('three', vox('uo' if i % 2 else 'ou', k, T(a + d) - T(a), .7, 1., .35, .7, .3, .35), T(a) + .012 * i) for i, k in enumerate(split(c))]
    r = np.random.default_rng(2); [m.add('brush', eq(r.normal(size=(int((T(b + 1) - T(b)) * SR), 2)), ('high', 1800), ('low', 8000, .6)) * (np.sin(np.pi * np.linspace(0, 1, int((T(b + 1) - T(b)) * SR))) ** 1.5)[:, None], T(b), .1) for b in range(0, 7)]
    m['bass'] = wide(sub([[0, 3.8, midi('eb2'), .7], [4, 1.8, midi('ab1'), .65], [6, 3, midi('eb2'), .6]], T, m.n, .3)); m.level(keys=-22, vibes=-21, three=-21.5, brush=-34, bass=-24); m['room'] = wet(m['vibes'] + m['three'] * 1.3 + m['keys'] * .5, room(2.4, 4300, .02, 62)) * .24; m.ride('three', [(0, 0), (5, 0), (6.5, -9)]); return m, dict(speak=5.6, lean=.4)


def sting_minuet():
    """Mi-nu-et. A harp clears its throat, and a choir agrees with it."""
    m = Mix(9, Tempo(80, [(5, 76), (9, 58)]), 3.); T = m.T; up = [k for o in range(3, 8) for k in (12 * o + 7, 12 * o + 11, 12 * o + 14 - 0)]; up = sorted(x for x in {12 * o + p for o in range(3, 8) for p in (2, 7, 9, 11)} if 43 <= x <= 91); m.ring('harp', 'harp', [[1.15 * (i / len(up)) ** .9, 3, k, .35 + .35 * i / len(up)] for i, k in enumerate(up)] + [[4 + .07 * i, 4, k, .5] for i, k in enumerate(split('g2+d3+g3+b3+d4+g4+b4+d5+g5'))], 1, .8, 4.2, 1.2, 5, .5)
    tune = [[1.25, .75, midi('d5'), .6], [2, 1, midi('b5'), .72], [3, 4.5, midi('g5'), .7]]; m.ring('bell', 'glock', [[a, d, n + 12, v] for a, d, n, v in tune], 1, .6, 4, 1.2, 3, .5)
    for name, v, notes in (('violins', .5, ((1.25, 1.75, 'a4+f#5'), (3, 4.5, 'b4+g5'))), ('violas', .45, ((1.25, 1.75, 'c4+d4'), (3, 4.5, 'b3+d4'))), ('cellos', .5, ((1.25, 1.75, 'd3'), (3, 4.5, 'g2+g3')))): m.sing('strings', name, [[a, d, k, v] for a, d, c in notes for k in split(c)], 1, .2, 2.4, up=.22, down=1.4, skip=.1)
    for a, d, n, v in tune: [m.add('choir', vox('a' if d > 2 else 'ao', k, T(a + d) - T(a) + .1, .5, 1. if k > 62 else .92, .22, .25, .22, .7 if d > 2 else .12), T(a) + .02 * i + .01 * j) for i, k in enumerate((n, n - (3 if n % 12 == 2 else 5 if n % 12 == 11 else 5), n - 12, n - 8 - (n % 12 == 11))) for j in range(2)]
    m.level(harp=-21, bell=-31, strings=-22.5, choir=-23); m['choir'] = sway(m['choir'], .5, .003, .014, .7); m['room'] = wet(m.sum('harp', 'strings') * .8 + m['choir'] * 1.4 + m['bell'], room(3.4, 4800, .03, 63)) * .3; return m, dict(speak=4.6, lean=.4)


def sting_foreshore():
    """Fore-shore, Fore-shore, mind the... and down the steps they go."""
    m = Mix(9, 108, 2.2); T = m.T; go = lambda p, ms=16: loose(p, ms, .1, 108); uke = lambda k, d, v: eq(pluck(k, min(1.1, d + .3), v, .986, .5), ('high', 190), ('peak', 620, 1.4, 4), ('low', 6500))
    m.struck('uke', uke, go([[b + .016 * i, .5, k, v] for b, c, v in ((0, 'g4+c5+e5+g5', .7), (.5, 'g4+c5+e5+g5', .45), (1, 'g4+c5+e5+g5', .6), (1.5, 'g4+c5+e5+g5', .45), (2, 'a4+c5+f5+a5', .7), (2.5, 'a4+c5+f5+a5', .45), (3, 'g4+c5+e5+g5', .6), (3.5, 'g4+b4+d5+g5', .5), (4, 'g4+b4+d5+f5', .7), (4.5, 'g4+b4+d5+f5', .5), (7.5, 'g4+c5+e5+c6', .7)) for i, k in enumerate(split(c))]), .5, 1.2)
    tune = part('g5:.5 e5:1 r:.5 | a5:.5 g5:1 r:.5 | c5:.5 d5:.5 f5:.9', 0, .7); m.sing('blow', 'melodica', go(tune, 20), 1, .04, 3.4, up=.012, down=.08, slide=.15, wander=12); m.struck('toy', toy, go(tune, 14), .5); steps = part('g6:.17 f6:.17 e6:.17 d6:.17 c6:.17 b5:.17 a5:.17 g5:.17 f5:.17 e5:.17 d5:.17 c5:.17', 5.3, .75); m.struck('toy', toy, loose(steps, 10, .15, 108), .5)
    wb = Recorded('woodblock').takes; m.drum('spoons', wb[:3], loose(hits('x.xxx.xxx.xxx.xxx.xx', 0, .25, .8), 9, .2, 108), .8); t = clock(.5 * SR); plop = np.sin(TAU * spin(300 + 900 * t * 4)) * fall(t, .05) + .5 * eq(noise(len(t)), ('band', 900, .7)) * fall(t, .1); m.add('plop', plop, T(7.42), .8); m.ring('bass', 'cellopizz', go([[b, .5, midi(k), .7] for b, k in ((0, 'c3'), (1, 'g2'), (2, 'f2'), (3, 'c3'), (4, 'g2'), (7.5, 'c3'))]), 1, .3, 3.5, 1, 1.2, .1)
    m.level(uke=-22, blow=-21, toy=-21, spoons=-28, plop=-26, bass=-23); m['room'] = wet(m.sum('uke', 'blow', 'toy', 'spoons', 'plop'), room(.6, 5600, .005, 64)) * .16; return m, dict(speak=7.9, lean=.5)


def sting_flat94():
    """Flat, flat, flat, ninety-FOUR. The aerial wobbles on the way out."""
    m = Mix(12, 132, 1.4); T, n = m.T, m.n; [m.add('vox', vox(snd, midi(k), T(d) * .95, v, 1.2, .1, 3, 0), T(a)) for a, d, snd, k, v in ((0, .25, 'ha', 'c5', .7), (.25, .25, 'ha', 'c5', .8), (.5, .5, 'ha', 'eb5', .9), (1.25, .25, 'ha', 'c5', .7), (1.5, .25, 'aI', 'bb4', .8), (1.75, .25, 'i', 'c5', .75), (2., 1.6, 'oa', 'f5', 1.))]
    for a, v in ((4, .5), (4.75, .4), (5.5, .3)): m.add('vox', vox('oa', midi('f5'), T(.5), v, 1.2, .1, 2, 0), T(a))
    m.drum('drums', kick(48, 170, .24, .35, 2.), [[a, 1, 0, 1] for a in (2, 4.5)]); m.drum('drums', clap(.1), [[a, 1, 0, .9] for a in (3, 5)], .7); m.drum('drums', [hat(.025), hat(.04)], swing(hits('x.xxx.xxx.xx....x.xx....', 0, .25, .7)), .5); t = clock(1.9 * SR); m.add('drop', drive(np.sin(TAU * spin(38 + 75 * fall(t, .45))) * fall(t, .8), 1.8) * shape(len(t), .004, down=.3), T(2), .8)
    m.struck('stab', lambda k, d, v: organ(k, .2, v, (.0, .2, 1, .85, .35, .45, .1, .25), .5, .06, .09), [[a, .3, k, .8] for a in (2, 2.75, 3.5) for k in split('ab4+c5+eb5+g5')], .3); m.add('siren', eq(siren(T(4), 420, 1300, 2.6), ('low', 2600)), T(4), .5); m['vox'] = eq(m['vox'], ('high', 300), ('peak', 3000, .8, 3))
    m.level(vox=-19, drums=-20, drop=-21, stab=-24, siren=-31); m['dub'] = echo(m['vox'] + m['stab'] * .6 + m['siren'] * .3, T(.75), .6, 2300, True, 9) * .6 + wet(m['vox'], room(1.5, 4600, .01, 65)) * .12; m.ride('dub', [(0, -4), (4, 0), (9, -6), (12, -22)]); return m, dict(speak=6., lean=.5)
