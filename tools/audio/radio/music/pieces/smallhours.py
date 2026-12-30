"""The Small Hours: four people who have been playing together for thirty years and have nothing left to prove, at about ten to two."""
from machines import *

split = lambda c: [midi(x) for x in c.split('+')]


def brushes(m, first, last, k='brush', feel=1.):
    """Wire brushes going round a snare drum: a swish on every beat, leaning on two and four, and a foot on the hi-hat."""
    r = np.random.default_rng(8)
    for b in range(first, last):
        t0, t1 = m.T(b), m.T(b + 1); n = int((t1 - t0) * 1.12 * SR); u = np.linspace(0, 1, n); x = eq(r.normal(size=(n, 2)), ('high', 1500), ('peak', 3800, .7, 5), ('low', 9000, .6)) * (np.sin(np.pi * u) ** 1.4 * (.55 + .45 * np.sin(np.pi * (u ** .6)) ** 2))[:, None]; m.add(k, x, t0 + r.normal() * .006, (.1 if b % 2 else .065) * feel)
        if b % 2: m.add(k + '.foot', eq(Recorded('hat').named('Close')[0], ('low', 9000)), t0 + r.normal() * .004, .5); m.add(k, eq(Recorded('snare').named('taps')[b % 2], ('low', 6500), ('high', 250)), t0 + r.normal() * .006, .2)
        if r.random() < .3: m.add(k, eq(Recorded('snare').named('taps')[0], ('low', 5000), ('high', 300)), t0 + (t1 - t0) * .667, .09)


def bass_notes(changes, at=0, walk=True):
    """A bass player: the root when the chord changes, somewhere sensible in between, and a step into the next one. `changes`: (root, chord notes, beats)."""
    out, b = [], at; r = np.random.default_rng(15)
    for i, (root, notes, long) in enumerate(changes):
        a = midi(root); nxt = midi(changes[(i + 1) % len(changes)][0]); tones = sorted({a + (x - a) % 12 for x in split(notes)} - {a}); nxt += 12 * round((a - nxt) / 12)
        if not walk or long < 2: out += [[b, long * .96, a, .78]]; b += long; continue
        line = [a] + [int(r.choice([t for t in tones if abs(t - a) <= 8] or [a + 7])) for _ in range(long - 2)] + [nxt + (1 if nxt <= a else -1) if long > 1 else a]
        if long == 4 and r.random() < .55: out += [[b, 1.9, a, .82], [b + 2, .95, line[1], .66], [b + 3, .92, line[-1], .62]]  # in two, with a nudge
        else: out += [[b + j, .95, q, .8 if j == 0 else .66] for j, q in enumerate(line)]
        b += long
    return out


def comp(changes, at=0, hits_=((0, 1.6, .5), (1.67, .6, .4), (2.67, 1.2, .46)), seed=2):
    """Somebody at a piano, listening."""
    out, b, r = [], at, np.random.default_rng(seed)
    for root, notes, long in changes:
        for o, d, v in hits_:
            if o < long and (o == 0 or r.random() < .62): o_ = o + (.0 if o or r.random() < .6 else .33); out += [[b + o_ + .02 * i, min(d, long - o_), n, v * (.9 + .2 * r.random())] for i, n in enumerate(split(notes))]
        b += long
    return out


def not_about_denise():
    """A ballad in B flat for tenor saxophone. It has no words, so it could be about anybody."""
    end = 104; m = Mix(end, Tempo(60, [(8, 62), (39, 60), (40, 64), (56, 66), (71, 60), (72, 62), (92, 58), (98, 46), (104, 34)]), 4.); go = lambda p, ms=16, k=.07: loose(p, ms, k, 62)
    A = [('bb1', 'd3+a3+c4+f4', 4), ('ab1', 'c3+gb3+bb3+d4', 4), ('g1', 'bb2+f3+d4', 4), ('gb1', 'bb2+e3+ab3+eb4', 4), ('c2', 'eb3+bb3+d4+f4', 4), ('f1', 'eb3+a3+d4', 4), ('d2', 'f3+a3+c4', 2), ('g1', 'f3+b3+eb4+ab4', 2), ('c2', 'eb3+bb3+d4+g4', 2), ('f1', 'eb3+a3+c4+g4', 2)]
    B = [('eb2', 'g3+bb3+d4+f4', 4), ('eb2', 'gb3+bb3+db4+f4', 2), ('ab1', 'gb3+c4+f4+bb4', 2), ('d2', 'f3+a3+c4+e4', 4), ('db2', 'e3+g3+bb3+c4', 4), ('c2', 'eb3+g3+bb3+d4', 4), ('f1', 'eb3+a3+d4+g4', 4), ('ab1', 'c3+g3+bb3+eb4', 2), ('g1', 'f3+b3+ab3+d4', 2), ('c2', 'eb3+g3+bb3+d4', 2), ('f1', 'eb3+g3+bb3+c4', 2)]
    Z = A[:4] + [('c2', 'eb3+bb3+d4+f4', 2), ('f1', 'eb3+a3+d4+gb4', 2), ('bb1', 'd3+a3+c4+f4', 4), ('eb2', 'gb3+bb3+c4+eb4', 4), ('bb1', 'd3+g3+c4+f4', 4)]; intro = [('eb2', 'gb3+bb3+c4+f4', 4), ('bb1', 'd3+a3+c4+f4', 4)]; ch = intro + A + B + Z
    a = 'r:1 d4:.5 f4:.5 a4:2 | c5:.5 bb4:1.5 f4:1 d4:1 | bb3:.5 d4:.5 f4:1 a4:2 | bb4:1.5! ab4:.5 eb4:2 | r:.5 eb4:.5 g4:.5 bb4:.5 d5:2 | c5:.5 d5:.5 a4:1 gb4:1 f4:1 | f4:1 a4:1 ab4:1 eb4:1 | d4:1.5 eb4:.5 g4:1 a4:1 |'
    b = 'bb4:1.5 d5:.5 f5:2! | f5:.5 gb5:.5 db5:1 c5:1 bb4:1 | a4:1 c5:.5 d5:.5 f5:2! | e5:1 bb4:1 g4:2 | eb4:.5 g4:.5 bb4:.5 d5:.5 eb5:1.5 d5:.5 | c5:1 a4:1 eb5:.5 d5:.5 g4:1 | c5:2 b4:1 ab4:1 | g4:1.5 r:.5 a4:.5 bb4:.5 c5:1 |'
    z = 'd5:1.5 c5:.25 a4:.25 f4:2 | c5:.5 bb4:1.5 f4:1 d4:1 | bb3:.5 d4:.5 f4:1 a4:1.5 c5:.5 | bb4:1.5 ab4:.5 eb4:2 | r:.5 eb4:.5 g4:.5 bb4:.5 d5:1 a4:1 | f4:3 r:1 | gb4:2? f4:2? | d4:3?'
    m.sing('sax', 'tenor', go(part(a, 8, .62) + part(b, 40, .74) + part(z, 72, .6), 24), 1, .07, 3., up=.045, down=.3, slide=.4, wander=9, swell=.2, skip=.1)
    m.ring('piano', 'piano', go(comp(ch), 14, .12), 1, .3, 4.2, 1.3, 5, .1); m.ring('piano', 'piano', go([[4 + .09 * i, 3.5, x, .5] for i, x in enumerate(split('bb1+f2+d3+a3+c4+f4+a4'))] + [[100 + .16 * i, 6, x, .42] for i, x in enumerate(split('bb1+f2+d3+g3+c4+f4+c5'))] + part('r:2.5 f5:.25 a5:.25 c6:.5 a5:.5 | r:4 | r:3 f5:1/3 g5:1/3 bb5:1/3', 32, .4) + part('r:2 d5:1/3 f5:1/3 a5:1/3 c6:1 | r:4', 92, .36)), 1, .5, 4.2, 1.3, 6, .3)
    m.ring('bass', 'basspizz', go([e for e in bass_notes(ch) if e[0] < 100] + [[100, 5, midi('bb1'), .7]], 10), 1, .22, 3.6, 1.1, 3.5, .12); brushes(m, 8, 100)
    m.level(sax=-18, piano=-25, bass=-21.5, brush=-33); m['brush.foot'] = m['brush.foot'] * amp(-39 - loudness(m['brush.foot'])); m['sax'] = eq(narrow(m['sax'], .4), ('low', 5200, .6), ('peak', 480, .8, 2)); m.ride('sax', [(0, 0), (99, 0), (103, -12)]); m['piano'] = pan(narrow(m['piano'], .6), -.25); m['bass'] = narrow(m['bass'], .3)
    m['room'] = wet(m['sax'] + m['piano'] * .8 + m['brush'] * .7 + m['brush.foot'], room(1.5, 4400, .018, 41)) * .17; return m, dict(intro=8, outro=96, lean=.45)


def wet_pavement():
    """In C minor. There is a thing stuck in the end of the trumpet."""
    end = 108; m = Mix(end, Tempo(66, [(8, 70), (70, 72), (72, 68), (88, 72), (100, 66), (104, 50), (108, 38)]), 4.); go = lambda p, ms=16, k=.07: loose(p, ms, k, 70)
    A = [('c2', 'eb3+b3+d4+g4', 4), ('c2', 'eb3+g3+bb3', 4), ('ab1', 'c4+d4+g4', 4), ('g1', 'f3+b3+eb4', 4), ('f1', 'ab3+eb4+g4', 4), ('d2', 'f3+ab3+c4', 2), ('g1', 'f3+b3+eb4+ab4', 2), ('c2', 'eb3+a3+d4+g4', 4), ('g1', 'f3+b3+eb4', 4)]; A2 = [('c2', 'eb3+bb3+d4+g4', 4), ('bb1', 'db4+f4+ab4', 2), ('eb2', 'db4+g4+c5', 2), ('ab1', 'c4+eb4+g4', 4), ('d2', 'f#3+c4+eb4+bb4', 4), ('g1', 'f3+c4+d4', 4), ('g1', 'f3+b3+d4+ab4', 4), ('c2', 'eb3+a3+d4+g4', 4), ('c2', 'eb3+b3+d4+g4', 4)]
    B = [('f1', 'ab3+c4+eb4', 4), ('bb1', 'ab3+d4+g4', 4), ('eb2', 'g3+d4+f4', 4), ('d2', 'f#3+c4+f4', 2), ('g1', 'f3+b3+ab4', 2)]; Z = [('c2', 'eb3+b3+d4+g4', 4), ('ab1', 'c4+d4+g4', 4), ('c2', 'eb3+b3+d4+g4', 4)]; ch = [('c2', 'eb3+b3+d4+g4', 4), ('c2', 'eb3+a3+d4+g4', 4)] + A + A2 + B + Z
    tune = part('r:1.5 g4:.5 b4:.5 d5:1.5 | eb5:1.5 d5:.5 bb4:2 | r:1 c5:.5 d5:.5 g5:2! | f5:.5 eb5:1.5 b4:2 | r:.5 c5:.5 ab4:.5 g4:.5 eb5:2 | d5:1 c5:.5 ab4:.5 b4:1 f4:1 | g4:3 r:1 | r:4 |', 8, .6) + part('r:.5 c5:.5 d5:.5 eb5:.5 g5:2! | f5:1 db5:1 c5:1 g4:1 | c5:1.5 bb4:.5 g4:2 | bb4:1 f#4:1 eb5:1 c5:1 | d5:2 c5:1 a4:1 | ab4:1 b4:1 d5:.5 f5:1.5! | eb5:1 d5:.5 c5:.5 a4:2 | r:4 |', 40, .66) + part('ab5:1.5! g5:.5 eb5:2 | d5:.5 g5:1.5 f5:1 d5:1 | bb4:.5 d5:.5 f5:1 g5:2 | f5:1 c5:1 b4:1 ab4:1 | r:1.5 g4:.5 b4:.5 d5:1.5 | c5:1 d5:.5 g5:2.5? | d5:6?', 72, .68)
    m.sing('horn', 'muted', go(tune, 26), 1, .06, 3.2, up=.02, down=.28, slide=.35, wander=9, swell=.22, skip=.09)
    vib = comp(ch, 0, ((0, 3.2, .5), (2.67, 1.2, .36)), 5) + part('r:1 g5:1/3 b5:1/3 d6:1/3 eb6:1 b5:1 | d6:2 r:2', 0, .42) + part('r:.67 eb5:1/3 g5:1/3 a5:1/3 d6:1/3 c6:1 g5:1', 36, .45) + part('r:.67 g5:1/3 b5:1/3 d6:1/3 eb6:1/3 d6:1 b5:1', 68, .42) + part('g5:1/3 b5:1/3 d6:1/3 g6:3', 105, .34)
    m.ring('vibes', 'vibes', go(vib, 13, .1), 1, .5, 4.6, 1.3, 5.5, .5); m.ring('bass', 'basspizz', go([e for e in bass_notes(ch) if e[0] < 104] + [[104, 5, midi('c2'), .7]], 9), 1, .2, 3.6, 1.1, 3.5, .1); brushes(m, 4, 104)
    m.ring('piano', 'piano', go([[4 * b + o + .03 * i, 1.8, midi(k), .4] for b, o, c in ((9, 1.67, 'eb4+a4+d5'), (17, 2.67, 'd5+g5+b5'), (13, 2.67, 'ab4+c5+f5'), (21, 2.67, 'ab4+d5+f5'), (24, 2.67, 'g4+b4+d5')) for i, k in enumerate(c.split('+'))]), 1, .4, 4, 1.3, 4, .3)
    trem = 1 + .16 * np.sin(TAU * 4.6 * clock(m.n)); m['vibes'] = narrow(m['vibes'], .7) * trem[:, None]; r = np.random.default_rng(5); m['street'] = eq(r.normal(size=(m.n, 2)), ('high', 700), ('low', 4200)) * .05
    m.level(horn=-19, vibes=-23.5, bass=-20.5, brush=-32, piano=-31, street=-46); m['brush.foot'] = m['brush.foot'] * amp(-39 - loudness(m['brush.foot'])); m['horn'] = eq(narrow(m['horn'], .35), ('low', 6500, .6)); m['vibes'] = pan(m['vibes'], .25); m['bass'] = narrow(m['bass'], .3); m.ride('street', [(0, 0), (100, 0), (107, -34)]); m.ride('horn', [(0, 0), (98, 0), (102, -10)])
    m['room'] = wet(m['horn'] * 1.1 + m['vibes'] * .7 + m['brush'] * .7 + m['piano'], room(2.2, 4200, .024, 42)) * .2; return m, dict(intro=8, outro=100, lean=.45)


def half_past_something():
    """A slow blues in F for organ, guitar and drums. He's lost the sleeve."""
    end = 112; m = Mix(end, Tempo(76, [(8, 77), (102, 77), (108, 66), (112, 50)]), 3.5); T, n = m.T, m.n; go = lambda p, ms=11, k=.08: loose(p, ms, k, 76); t3 = 1 / 3
    blues = [('f', 'a3+eb4+g4', 4), ('bb', 'ab3+d4+g4', 4), ('f', 'a3+eb4+g4', 4), ('f', 'a3+eb4+ab4', 4), ('bb', 'ab3+d4+g4', 4), ('b', 'ab3+d4+f4', 4), ('f', 'a3+eb4+g4', 4), ('d', 'f#3+c4+f4', 4), ('g', 'bb3+f4+a4', 4), ('c', 'bb3+e4+a4', 4), ('f', 'a3+eb4+g4', 2), ('d', 'f#3+c4+f4', 2), ('g', 'bb3+f4+a4', 2), ('c', 'bb3+e4+ab4', 2)]
    walk = 'f2 a2 c3 a2 | bb2 a2 ab2 g2 | f2 g2 a2 c3 | f3 eb3 c3 a2 | bb2 d3 f3 d3 | b2 d3 f3 d3 | c3 a2 f2 g2 | d3 c3 a2 f#2 | g2 bb2 d3 g3 | c3 bb2 g2 e2 | f2 a2 d3 f#2 | g2 bb2 c3 e2'.replace('|', ' ').split()
    pedals = [[8 + i + c * 48, 1., midi(k), .8 if i % 4 == 0 else .68] for c in (0, 1) for i, k in enumerate(walk)] + [[i, 1., midi(k), .75] for i, k in enumerate('f2 f2 a2 c3 bb2 c3 d3 e3'.split())] + [[104, 1.9, midi('f2'), .8], [106, 1.9, midi('e2'), .7], [108, 5, midi('f2'), .8]]
    m['pedals'] = wide(eq(sub(pedals, T, n, .5, .012, 1.5), ('low', 900)))
    head = f'f5:{2*t3}! ab5:{t3} f5:{2*t3} eb5:{t3} c5:1 r:1 | r:1 ab4:{t3} a4:{t3} c5:{t3} d5:1 r:1 | f5:{2*t3}! ab5:{t3} f5:{2*t3} eb5:{t3} c5:1 r:{2*t3} c5:{t3} | eb5:1 c5:{2*t3} a4:{t3} f4:1 r:1 | ab5:{2*t3}! bb5:{t3} ab5:{2*t3} f5:{t3} d5:1 r:1 | r:1 f5:{t3} ab5:{t3} b5:{t3} d6:1 b5:1 | c6:{2*t3}! a5:{t3} f5:{2*t3} eb5:{t3} c5:1 r:1 | f#5:1 a5:{2*t3} c6:{t3} eb6:1 c6:1 |'\
           f'd6:1! bb5:{2*t3} a5:{t3} f5:1 d5:1 | e5:{2*t3} g5:{t3} bb5:{2*t3} a5:{t3} ab5:1 g5:1 | f5:{2*t3} eb5:{t3} c5:1 r:2 | r:{2*t3} ab4:{t3} a4:{t3} c5:{t3} d5:{t3} f5:1 r:1 |'
    solo = f'r:{2*t3} c6:{t3} eb6:{2*t3}! c6:{t3} a5:1 f5:1 | ab5:{t3} f5:{t3} d5:{t3} f5:1 r:2 | r:{t3} f5:{t3} ab5:{t3} a5:{2*t3} c6:{t3} f6:2! | eb6:{t3} c6:{t3} a5:{t3} eb6:{t3} c6:{t3} a5:{t3} eb6:{t3} c6:{t3} a5:{t3} f5:1 | d6:3! bb5:{2*t3} ab5:{t3} | f5:{t3} ab5:{t3} b5:{t3} d6:{t3} b5:{t3} ab5:{t3} f5:1 r:1 | c6:{2*t3}! eb6:{t3} f6:1 eb6:{2*t3} c6:{t3} a5:1 | f#5:{t3} a5:{t3} c6:{t3} eb6:{t3} d6:{t3} c6:{t3} bb5:1 a5:1 |'\
           f'bb5:{t3} a5:{t3} g5:{t3} f5:{2*t3} d5:{t3} bb4:1 r:1 | e5:{t3} g5:{t3} bb5:{t3} d6:{2*t3} bb5:{t3} g5:1 e5:1 | f5:{2*t3} ab5:{t3} a5:{t3} c6:{t3} d6:{t3} c6:1 a5:1 | g5:{2*t3} f5:{t3} e5:{2*t3} g5:{t3} c5:1 r:1 |'
    lead = part(head, 8, .72) + part(solo, 56, .78) + part(f'f5:{2*t3} ab5:{t3} f5:{2*t3} eb5:{t3} c5:1 r:1 | a4+c5+eb5+f5+a5:5?', 104, .62)
    for a, d, k, v in go(lead, 13): t = T(a); m.add('organ', organ(k, T(a + d) - t, v, (.75, .8, 1., .0, .0, .0, .0, .12), .35, .035) + np.pad(.5 * v * np.sin(TAU * hz(k) * 3 * clock(.28 * SR)) * fall(clock(.28 * SR), .07), (0, max(0, int((T(a + d) - t + .035) * SR) - int(.28 * SR))))[: int((T(a + d) - t + .035) * SR)], t, .3 * (.6 + .5 * v))
    ch = [('f', 'a3+eb4+g4', 4), ('c', 'bb3+e4+a4', 4)] + blues + blues
    stabs, b = [], 0
    for r_, c, long in ch:
        stabs += [[b + o, .3, x, v] for o, v in (((2 * t3, .5), (2 + 2 * t3, .42)) if long == 4 else ((2 * t3, .5),)) for x in split(c)]; b += long
    m.struck('comp', lambda k, d, v: organ(k, d + .1, v, (.3, .4, 1, .3, 0, 0, 0, 0), .4, .05), go([e for e in stabs if e[0] < 56]), .1, .8)
    ans = part(f'r:2 r:{2*t3} c5:{t3} eb5:{2*t3} f5:{t3} | r:3 r:{t3} f5:{t3} eb5:{t3} | r:3 r:{2*t3} ab4:{t3} | r:3 c5:{t3} eb5:{t3} f5:{t3} | r:3 r:{2*t3} f5:{t3} | r:4 | r:3 f5:{t3} eb5:{t3} c5:{t3} | r:4 | r:4 | r:4 | r:2 a5:{t3} f5:{t3} eb5:{t3} c5:{2*t3} a4:{t3} | f4:1 r:3', 8, .7); chop = [[a + 2 * t3 * 0, .35, x - (0 if x < 70 else 12), v] for a, _, x, v in stabs if a >= 56]
    gtr = lambda k, d, v: drive(eq(pluck(k, min(2.4, d + .5), v, .9975, .55), ('high', 90), ('peak', 300, .8, 3), ('low', 3200, .7)) * 1.6, 1.3); m.struck('guitar', gtr, go(ans + part('r:2 f4+a4+eb5+g5:.4 r:1.6 | r:4', 0, .6), 14), .5, 1.1); m.struck('guitar', gtr, go(chop, 9), .16, .9); m.struck('guitar', gtr, [[108.05 + .06 * i, 4, midi(k), .6] for i, k in enumerate(('f3', 'c4', 'eb4', 'a4', 'd5'))], .4)
    hat_, sn, cy = Recorded('hat'), Recorded('snare'), Recorded('cymbal'); ride_ = eq(cy.named('stick_mp')[0], ('high', 1600), ('peak', 2620, 4, -9), ('peak', 3250, 4, -7)); ride_ = ride_[: int(1.3 * SR)] * shape(int(1.3 * SR), .001, down=.6)[:, None]
    m.drum('drums', ride_, go([[b + o, 1, 0, v] for b in range(1, 108) for o, v in ((0, .5), (2 * t3, .34))], 7), .3); m.drum('drums', hat_.named('Close'), go([[b, 1, 0, .6] for b in range(1, 108, 2)], 6), .9); m.drum('drums', sn.named('HitSN_v5'), go([[b, 1, 0, .52] for b in range(9, 108, 2)], 7), .75); m.drum('drums', sn.named('HitSN_v3'), go([[b + 2 * t3, 1, 0, .3] for b in range(8, 108) if b % 4 in (1, 2)], 9, .3), .7)
    m.drum('drums', eq(kick(54, 60, .16, .12, 1.2), ('low', 2500)), go([[b, 1, 0, .5] for b in range(8, 108, 2)] + [[b + 2 * t3, 1, 0, .35] for b in range(11, 108, 8)], 7), .55); m.add('drums', cy.named('hit_mp')[0] * .7, T(108)); m.drum('drums', sn.named('HitSN_v5'), go([[7 + i * t3, 1, 0, .35 + .1 * i] for i in range(3)] + [[55 + i * t3, 1, 0, .35 + .1 * i] for i in range(3)], 5), .8)
    f = np.interp(clock(n), [T(b) for b in (0, 71, 73, 75, 88, 92, 100, 109, 111)], [.85, .85, 5.9, 6.4, 6.3, .9, .85, .9, 6.2]); m['organ'] = leslie(drive(m['organ'].mean(1) * 1.7, 1.5), f); m['comp'] = leslie(m['comp'].mean(1), f * .98)
    m.level(organ=-19, pedals=-21, guitar=-22.5, comp=-28, drums=-23.5); [m.ride(k, [(0, 0), (107.8, 0), (108, -3.5), (112, -15)]) for k in ('organ', 'pedals')]; m['guitar'] = pan(m['guitar'], -.35); m['drums'] = narrow(m['drums'], .7); m['room'] = wet(m['organ'] * .6 + m['guitar'] + m['drums'] * .7, room(1., 4800, .01, 43)) * .15; return m, dict(intro=8, outro=100, lean=.5)


def leave_the_light_on():
    """In E flat minor. Eighty beats a minute, all of them late."""
    m = Mix(136, 80, 3.); T, n = m.T, m.n; s = lambda p, how=.3: swing(p, how); lazy = lambda p, late=.045: move(p, late)
    ch = [('eb2', 'gb3+bb3+db4+f4'), ('ab1', 'gb3+b3+eb4+bb4'), ('b1', 'eb3+bb3+db4+gb4'), ('bb1', 'd3+ab3+db4+gb4')]; hook = [('gb1', 'bb3+db4+f4+ab4'), ('f1', 'ab3+b3+eb4+gb4'), ('bb1', 'ab3+d4+gb4+b4'), ('eb2', 'gb3+bb3+db4+f4')]; plan = ch + ch + ch + hook + hook + ch + hook + hook + [('eb2', 'gb3+bb3+db4+f4'), ('eb2', 'gb3+bb3+db4+f4')]; on = range(4, 32)
    keys = [e for b, (_, c) in enumerate(plan) for e in part(f'{c}:1.72 r:.03 {c}:.95? r:.05 {c}:1.2? r:.05' if b % 2 == 0 else f'{c}:2.7 r:.05 {c}:1.2? r:.05', 4 * b, .55)]; m.struck('keys', rhodes, loose(lazy(s(keys), .03), 11, .1, 80), .3)
    kk = eq(kick(50, 80, .2, .2, 1.4), ('low', 3000)); sn = eq(wide(snare(178, .1, .06, .75, .15)), ('low', 7500)) + .6 * np.pad(Recorded('snare').named('HitSN_v5')[0], ((0, max(0, int(.34 * SR) - len(Recorded('snare').named('HitSN_v5')[0]))), (0, 0)))[: int(.34 * SR)]
    m.drum('drums', wide(kk), loose(s([e for b in on for e in hits('X......x..x.....' if b % 2 == 0 else 'X..x......x..o..', 4 * b)]), 5, .06, 80)); m.drum('drums', sn, loose(lazy([e for b in on for e in hits('....X.......X...', 4 * b)], .055), 5, .05, 80), .8); m.drum('drums', Recorded('snare').named('stick_v1'), loose(s([e for b in on for e in hits('.......-.-.....-', 4 * b)]), 7, .2, 80), .5)
    m.drum('hats', [hat(.03, .4), hat(.022, .5), hat(.035, .4)], loose(s([e for b in on for e in hits('x-o-x-o-x-ox.-o-', 4 * b)]), 6, .16, 80), .5); m.drum('hats', hat(.14, .35), s([e for b in on if b % 4 == 3 for e in hits('..............x.', 4 * b)]), .4)
    root = lambda b: plan[b][0]; bl = [e for b in on for e in part(f'{root(b)}:1.25! r:.5 {root(b)}:.25? {root(b)}:.75 r:.25 {root(b)}:.5? {root(min(33, b + 1))}:.25? r:.25' if b % 2 == 0 else f'{root(b)}:1.5! r:.75 {root(b)}:.75 r:.5 {root(min(33, b + 1))}:.25? r:.25', 4 * b)] + [[128, 6, midi('eb2'), .7]]; m['bass'] = wide(sub(lazy(s(bl), .02), T, n, .32, .035, 1.4))
    gtr = lambda k, d, v: eq(pluck(k, min(2.2, d + .4), v, .997, .5), ('high', 140), ('peak', 420, .9, 2), ('low', 4200, .6)); verse = part('r:2 bb4:.5 db5:.5 eb5:1 | db5:.5 bb4:.5 ab4:1 r:2 | r:2 gb4:.5 ab4:.5 bb4:1 | ab4:.75 gb4:.25 bb3:1 r:2', 0, .62); light = part('f5:1.5 eb5:.5 db5:1 bb4:1 | r:1 eb5:.5 db5:.5 b4:1 ab4:1 | d5:1.5 b4:.5 ab4:1 gb4:1 | f4:.5 gb4:.5 bb4:2 r:1', 0, .7)
    m.struck('guitar', gtr, loose(lazy(s([e for b in (4, 8, 20) for e in move(verse, 4 * b)] + [[a, d, k, v] for b in (28,) for a, d, k, v in move(light, 4 * b)]), .03), 12, .09, 80), .5, 1.1)
    # Three people behind him, one word between them.
    for b0 in (12, 16, 24, 28):
        for voice, (line, v) in enumerate(((light, .8), ([[a, d, max(q for c in (plan[int(b0 + a // 4)][1].split('+'),) for x in c for q in (midi(x), midi(x) + 12) if q < k - 2), w] for a, d, k, w in light], .5))):
            for a, d, k, w in lazy(s(move(line, 4 * b0)), .05): m.add('voices', vox('ou' if d < 1 else 'uo', k, T(a + d) - T(a) + .05, v * w, 1.0, .3, 1.1, .3, .12), T(a) + dice.normal() * .012, 1)
    r = np.random.default_rng(6); m['dust'] = eq((r.random((n, 2)) < 1.1e-4) * r.normal(size=(n, 2)) * 1.4, ('low', 4500), ('high', 600)) + eq(r.normal(size=(n, 2)), ('low', 900), ('high', 90)) * .004
    m['keys'] = m['keys'] * np.stack([1 + .28 * np.sin(TAU * 3.1 * clock(n)), 1 - .28 * np.sin(TAU * 3.1 * clock(n))], 1); m['voices'] = sway(eq(m['voices'], ('high', 280), ('low', 6500)), .9, .0018)
    m['hats'] = eq(m['hats'], ('low', 8000, .6)); m.level(keys=-22, drums=-20.5, hats=-33, bass=-19.5, guitar=-23.5, voices=-22.5, dust=-44); m.ride('dust', [(0, 0), (130, 0), (136, -30)]); m['guitar'] = pan(m['guitar'], .3); m['keys'] = squeeze(m['keys'], -32, 2.5, .004, .16, m['drums'], 3)
    m['room'] = wet(m['voices'] * 1.2 + m['guitar'] + m['keys'] * .4 + m['drums'] * .25, room(1.8, 4600, .02, 44)) * .2 + echo(m['voices'] * .5 + m['guitar'] * .4, T(.75), .36, 2200) * .35; return m, dict(intro=16, outro=128, lean=.5, sung=('voices',))
