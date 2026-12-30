"""Full Beam: what plays while you wait to be furious. Library music from about 1972, by people who were paid by the hour and gave it everything."""
from machines import *

split = lambda c: [midi(x) for x in c.split('+')]


def kitman(m, k='drums'):
    """A drummer in a small dry room. Returns play(sound, pattern, first bar, bars, how loud)."""
    sn, bd, ht, cy, to, bo, co = (Recorded(n) for n in ('snare', 'bassdrum', 'hat', 'cymbal', 'cajon', 'bongo', 'conga')); low = eq(kick(58, 85, .13, .3, 1.3), ('low', 4200)); near = lambda x, s: x[: int(s * SR)] * shape(min(len(x), int(s * SR)), .0005, down=s * .4)[:, None]
    box = dict(K=[wide(low)], S=[near(x, .28) for x in sn.named('HitSN_v7')], G=[near(x, .15) for x in sn.named('HitSN_v3')], X=[near(x, .1) for x in Recorded('snare2').named('Xstick')], H=[near(x, .09) for x in ht.named('HitC_v3', 'HitC_v2')], O=[near(x, .3) for x in ht.named('HitLoose')], R=[eq(near(cy.named('stick_pp')[0], .8), ('high', 2500), ('peak', 2620, 4, -8))], C=[near(cy.named('stick_f1')[0], 2.4)],
               b=bo.named('BongoH_Hit1_v3'), B=bo.named('BongoL_Hit1_v3', 'BongoL_Hit1_v2'), c=co.named('Quinto_HitN_v3'), T=[near(np.stack([np.interp(np.arange(0, len(x) - 1, f), np.arange(len(x)), x[:, c]) for c in (0, 1)], 1), .45) for x in co.named('Tumba_HitN_v3') for f in (.62,)], t=[near(np.stack([np.interp(np.arange(0, len(x) - 1, f), np.arange(len(x)), x[:, c]) for c in (0, 1)], 1), .4) for x in co.named('Conga_HitN_v3') for f in (.8,)], s=Recorded('shaker').named('Double', 'High'), m=Recorded('tambourine').takes[:2], w=Recorded('cowbell').takes[:1])
    vol = dict(K=.95, S=.62, G=.4, X=.6, H=.32, O=.34, R=.3, C=.5, b=.42, B=.45, c=.42, T=.7, t=.65, s=.35, m=.3, w=.28)
    def play(sound, text, first, times=1, vel=1., beats=4, step=.25, ms=5, feel=0.):
        p = [e for i in range(times) for e in move(hits(text, 0, step, vel), beats * (first + i))]; m.drum(k + '.' + sound, box[sound], loose(swing(p, feel, step) if feel else p, ms, .1, 110), vol[sound])
    def done(level, crunch=1.25, wet_=.12):
        ks = [q for q in m.stems if q.startswith(k + '.')]; x = sum(m.stems.pop(q) for q in ks); x = squeeze(x * amp(-18 - loudness(x)), -20, 3, .006, .09); x = drive(x * 1.2, crunch); m[k] = narrow(x + wet_ * wet(x, room(.45, 5200, .004, 51)), .75); m[k] = m[k] * amp(level - loudness(m[k]))
    return play, done


def temporary_lights():
    """Bossa nova in F, for waiting. Sylvia Marsh and Her Vibes would like you to know that you are moving up the queue."""
    end = 160; m = Mix(end, Tempo(124, [(150, 124), (157, 112), (160, 80)]), 3.); go = lambda p, ms=9, k=.08: loose(p, ms, k, 124)
    A = [('f2', 'a3+e4+g4', 4), ('f2', 'a3+e4+g4', 4), ('g2', 'bb3+f4+a4', 4), ('c2', 'bb3+e4+a4', 4), ('a2', 'g3+c4+e4', 4), ('d2', 'f#3+c4+eb4', 4), ('g2', 'bb3+f4+a4', 2), ('c2', 'bb3+e4+a4', 2), ('f2', 'a3+e4+g4', 4)]; B = [('bb1', 'a3+d4+f4', 4), ('bb1', 'g3+db4+f4', 4), ('a2', 'g3+c4+e4', 4), ('d2', 'f#3+c4+e4', 4), ('g2', 'f3+b3+e4', 4), ('g2', 'f3+b3+e4', 4), ('g2', 'bb3+f4+a4', 4), ('c2', 'bb3+e4+g4', 4)]
    ch = A[:2] + A[2:4] + A + A + B + A + [('g2', 'bb3+f4+a4', 4), ('c2', 'bb3+e4+a4', 4), ('f2', 'a3+e4+g4', 4), ('f2', 'a3+e4+g4', 4)]; five = {'f2': 'c2', 'g2': 'd2', 'c2': 'g1', 'a2': 'e2', 'd2': 'a1', 'bb1': 'f2'}
    gtr = lambda k, d, v: eq(pluck(k, min(1.4, d + .15), .4 + .5 * v, .994, .6), ('high', 110), ('peak', 210, 2, 3), ('peak', 420, 2, 2), ('low', 5200, .6)); g, bs, b = [], [], 0
    for i, (r, c, long) in enumerate(ch):
        pat = ((0, .4), (1, .4), (2.5, .9), (3.5, .4)) if i % 2 == 0 else ((0.5, .9), (2, .4), (3, .9))
        for o, d in pat:
            if o < long and b + o < 156: g += [[b + o + .012 * j, d, x, .52] for j, x in enumerate(split(c))]
        if b < 156: bs += [[b, 1.4, midi(r), .75], [b + 1.5, .45, midi(r), .5]] + ([[b + 2, 1.4, midi(five[r]), .68], [b + 3.5, .45, midi(five[r]), .48]] if long == 4 else [])
        b += long
    m.struck('guitar', gtr, go(g), .4, 1.1); m.struck('guitar', gtr, [[156 + .1 * i, 4, midi(k), .5] for i, k in enumerate(('f2', 'c3', 'a3', 'e4', 'g4', 'c5'))], .5); m.ring('bass', 'basspizz', go(bs + [[156, 4, midi('f2') - 0, .7]]), 1, .12, 3.4, 1.1, 2.5, .06)
    a = 'r:.5 c5:.5 a4:.5 c5:1 d5:.5 c5:1 | a4:2.5 r:.5 a4:.5 bb4:.5 | r:.5 d5:.5 bb4:.5 d5:1 f5:.5 d5:1 | a4:2 r:1 g4:.5 a4:.5 | c5:1.5 e5:.5 g5:1.5 e5:.5 | eb5:1.5 c5:.5 a4:1.5 f#4:.5 | bb4:.5 d5:1 f5:.5 e5:.5 d5:1 bb4:.5 |'; e1 = 'c5:2.5 r:1.5 |'; e2 = 'a4:.5 c5:.5 f5:2 r:1 |'
    b_ = 'd5:1.5 f5:.5 a5:2 | g5:1.5 f5:.5 db5:2 | c5:1.5 e5:.5 g5:2 | f#5:.5 e5:1 d5:.5 a4:2 | b4:.5 d5:.5 e5:.5 g5:1 f5:.5 d5:1 | e5:1 d5:.5 b4:2 r:.5 | bb4:.5 d5:.5 f5:.5 a5:1 g5:.5 f5:1 | e5:.5 g5:1 bb5:.5 e5:2 |'
    m.ring('vibes', 'vibes', go(part(a + e1, 16, .68) + part(a + e2, 48, .7) + part(b_, 80, .64) + part(a + e2, 112, .74) + part('r:.5 d5:.5 f5:.5 a5:1 f5:.5 d5:1 | e5:.5 g5:.5 bb5:.5 a5:1 g5:.5 e5:1 | c5:.5 e5:.5 a5:.5 g5:2.5 | r:1 c6:1/3 e6:1/3 g6:1/3 c7:2', 144, .6), 10), 1, .4, 4.8, 1.3, 3.2, .25)
    m.sing('flute', 'flute', go(part('r:4 | r:2 e5:.5 f5:.5 g5:1 | a5:3 r:1 | g5:1 e5:1 c5:2 | r:4 | c5:1 eb5:1 f#5:2 | a5:1.5 g5:.5 e5:2 | c5:3 r:1', 48, .42, 0) + part('f5:4 | f5:4 | e5:4 | a5:2 f#5:2 | d5:4 | d5:2 f5:2 | d5:4 | c5:2 e5:2', 80, .4) + part('r:4 | r:2 e5:.5 f5:.5 g5:1 | a5:3 r:1 | g5:1 e5:1 c5:2 | r:4 | c5:1 eb5:1 f#5:2 | a5:1.5 g5:.5 e5:2 | c5:3 r:1', 112, .46), 14), 1, .06, 3, up=.03, down=.2, slide=.1, wander=5)
    lines = [('a4', 'e4'), ('a4', 'e4'), ('a4', 'f4'), ('a4', 'e4'), ('g4', 'e4'), ('f#4', 'eb4'), ('a4', 'f4'), ('g4', 'd4')]; m.sing('strings', 'violins', go([[at + 4 * i, 4, midi(k), .4] for at in (48, 112) for i, q in enumerate(lines) for k in q] + [[80 + 4 * i, 4, midi(k), .44] for i, q in enumerate((('a4', 'f4'), ('g4', 'f4'), ('g4', 'e4'), ('f#4', 'e4'), ('f4', 'd4'), ('f4', 'd4'), ('a4', 'f4'), ('g4', 'e4'))) for k in q], 20), 1, .15, 2.2, up=.14, down=.5, skip=.15)
    play, done = kitman(m); play('X', 'x..x..x...x..x..', 4, 35, .8); play('s', 'xoxoxoxoxoxoxoxo', 2, 37, .7); play('R', 'x.x.x.x.x.x.x.x.', 20, 8, .6); play('K', 'x.....xox.....xo', 4, 35, .45); play('m', '....x.......x...', 28, 8, .4); done(-28, 1.1, .16)
    trem = 1 + .14 * np.sin(TAU * 5.4 * clock(m.n)); m['vibes'] = narrow(m['vibes'], .7) * trem[:, None]; m.level(vibes=-18.5, guitar=-23, bass=-21, flute=-26, strings=-27)
    for k, p in dict(vibes=.12, guitar=-.35, flute=.35, strings=-.2).items(): m[k] = pan(narrow(m[k], .65), p)
    m['room'] = wet(m['vibes'] * .7 + m['flute'] + m['strings'] + m['guitar'] * .4, room(1.4, 5400, .014, 52)) * .17; return m, dict(intro=16, outro=152, lean=.5)


def man_from_the_council():
    """In D minor, on tiptoe. He has a clipboard and he is not going to say what for."""
    end = 124; m = Mix(end, Tempo(98, [(110, 98), (118, 92), (120, 98)]), 2.); go = lambda p, ms=8, k=.09: loose(p, ms, k, 98); at = lambda b: 4 * b
    creep = "d2:.5 r:.5 d2:.25' f2:.25' r:.5 g2:.5' ab2:.5' a2:.5' r:.5 | d3:.5' r:.5 c3:.25' a2:.25' r:.5 ab2:.5' g2:.5' f2:.25' e2:.25' r:.5"; up4 = [[a, d, n + 5, v] for a, d, n, v in part(creep)]; turn = part("bb1:.5 r:.5 bb1:.25' d2:.25' r:.5 f2:.5' g2:.5' ab2:.5' r:.5 | a1:.5 r:.5 c#2:.5' e2:.5' g2:.5' e2:.5' c#2:.25' a1:.25' r:.5")
    form = ['i', 'i', 'i', 'i', 'iv', 'i', 't', 'i', 'i', 'iv', 'i', 't', 'mid', 'mid', 'i']; bass = []
    for i, f in enumerate(form):
        if f != 'mid': bass += move({'i': part(creep), 'iv': up4, 't': turn}[f], at(2 * i))
    bass += part("d2:3.5' r:.5 | d2:1' d2:1' eb2:1' e2:1' | f2:3.5' r:.5 | f2:1' e2:1' eb2:1' a1:1'", at(24)); m.ring('bass', 'basspizz', go(bass), 1, .14, 4, 1, 1.6, .04); m.ring('shoes', 'bassoonstac', go(move(bass, 0, 12)), 1, .04, 3.6, 1, .6)
    m.ring('pizz', 'cellopizz', go([[a, d, n + 12, v * .8] for a, d, n, v in bass if a >= at(8)]), 1, .1, 3.4, 1.1, 1, .04)
    q = part("r:1 a4:.5 d5:.5 f5:1.5 e5:.5 | eb5:1 d5:.5 a4:2 r:.5 | r:1 ab4:.5 a4:.5 d5:.5 c5:.5 ab4:1 | a4:1.5' r:2.5", 0, .7); q2 = part("r:1 d5:.5 g5:.5 bb5:1.5 a5:.5 | ab5:1 g5:.5 d5:2 r:.5 | r:.5 f5:.5 e5:.5 d5:.5 c5:.5 a4:.5 ab4:1 | a4:1 d5:2 r:1", 0, .72); q3 = part("r:.5 d5:.5 f5:.5 g5:.5 ab5:1 f5:1 | e5:1 c#5:.5 a4:2 r:.5 | r:.5 a4:.5 d5:.5 f5:.5 ab5:.5 g5:.5 f5:.5 d5:.5 | a4:1 d5:1.5' r:1.5", 0, .72)
    m.sing('horn', 'muted', go(move(q, at(4)) + move(q2, at(8)) + move(q3, at(12)) + move(q, at(16)) + move(q3, at(20)), 12), 1, .05, 3.4, up=.012, down=.12, slide=.3, wander=6)
    for b in (3, 7, 11, 15, 23): m.ring('vibes', 'vibes', [[at(b) + 2 + .5 * i, 2, midi(k), .55] for i, k in enumerate(('d5', 'ab5', 'c#6'))], 1, .4, 5, 1.2, 3, .4)
    twang = lambda k, d, v: eq(pluck(k, min(2.4, d + .4), v, .9975, .3), ('high', 130), ('peak', 2400, .9, 5), ('low', 6800)); m.struck('twang', twang, go(part("r:4 | r:3 d4:.5 c4:.5 | r:4 | r:3 a3:.5 c4:.5", at(16), .7) + part("d3:3 r:1 | r:1 f3:.5 e3:.5 d3:2 | f3:3 r:1 | r:1 ab3:.5 g3:.5 f3:1 a3:1", at(24), .8) + part('d3:4', at(0), .7)), .5, 1.1); lfo = .62 + .38 * np.sin(TAU * 6.1 * clock(m.n)); m['twang'] = m['twang'] * lfo[:, None]
    for i, c in enumerate(('d4+f4+c#5', 'd4+f4+c5', 'd4+f4+b4', 'd4+f4+bb4')): m.sing('hush', 'violins', go([[at(24) + 4 * i, 4, x, .5] for x in split(c)], 20), 1, .1, 2.4, up=.2, down=.4)
    st = [(at(b) + o, c, v) for b, c in ((9, 'g3+bb3+e4+a4'), (13, 'bb3+d4+e4+ab4'), (17, 'f3+a3+b3+e4'), (19, 'g3+bb3+e4+a4'), (21, 'f3+a3+b3+e4'), (23, 'g3+c#4+f4+bb4')) for o, v in ((3, .7), (3.5, .85))]; [m.add('organ', organ(x, .11, v, (.6, .4, 1, .6, .4, .3, .1, .2), .5, .03), m.T(a), .3 * v) for a, c, v in st for x in split(c)]
    play, done = kitman(m); play('H', '..o...o...o...o.', 0, 28, .8, feel=.25); play('B', 'x.....o.x..o..o.', 4, 24, .75, feel=.25); play('b', '...x.o....x.o..x', 4, 24, .7, feel=.25); play('X', '....x.......x...', 4, 20, .7); play('K', 'x.........x.....', 4, 20, .6); play('G', '.......o.......o', 8, 16, .5, feel=.25); play('S', '............x.xx', 23, 1, .6); play('T', 'x...............', 24, 4, .7); play('C', 'x...............', 24, 1, .5)
    snaps = eq(noise(.09 * SR) * fall(clock(.09 * SR), .012), ('band', 2100, 1.8)) * 3; m.drum('snap', wide(snaps), go([[at(b) + o, 1, 0, .7] for b in [*range(0, 4), *range(24, 28)] for o in (1, 3)]), .6); done(-25, 1.15, .14)
    last = at(30); [m.add('stab', x_, m.T(last), v) for x_, v in ((Recorded('cymbal').named('stick_f1')[0][: int(1.6 * SR)] * shape(int(1.6 * SR), .001, down=1)[:, None], .5),)]; m.ring('brass', 'bones', [[last, .7, midi(k), .95] for k in ('d3', 'a3', 'c#4')], 1, .1, 5, 1, .8); m.ring('brass', 'trumpetstac', [[last, .7, midi(k), .95] for k in ('f4', 'a4', 'c#5', 'e5')], .8, .1, 5, 1, .8); m.ring('bass', 'basspizz', [[last, 2, midi('d2'), .95]], 1, .3, 5, 1, 2, .3)
    m.ring('brass', 'bones', go([[at(b) + 3.75, .3, midi(k), .8] for b in (15, 27) for k in ('g3', 'c#4')]), 1, .05, 4.5, 1, .5)
    m.level(bass=-19.5, shoes=-26, pizz=-26, horn=-19.5, vibes=-27, twang=-25, hush=-27, organ=-29, snap=-33, brass=-26, stab=-33)
    for k, p in dict(shoes=.3, pizz=-.3, horn=-.1, vibes=.4, twang=-.4, organ=.35, brass=.15).items(): m[k] = pan(narrow(m[k], .5), p)
    m['room'] = wet(m.sum('horn', 'vibes', 'twang', 'hush', 'snap', 'brass') + m['shoes'] * .7 + m['organ'], room(1.2, 5000, .012, 53)) * .17; return m, dict(intro=16, outro=112, lean=.55)


def ring_road():
    """A minor, a hundred and thirty-four, windows down. Nobody has ever driven like this on the North Circular."""
    end = 168; m = Mix(end, 134, 2.6); T, n = m.T, m.n; go = lambda p, ms=6, k=.08: loose(p, ms, k, 134); at = lambda b: 4 * b
    gal = lambda r: part(f"{r}:.5! {r}:.25? {r}:.25 {r}:.5 {r}:.25? {r}:.25 {r}:.5! {r}:.25? {r}:.25 ", 0, .8); up = lambda k, s: midi(k) + s
    plan = ['a'] * 4 + ['a', 'a', 'd', 'a', 'a', 'a', 'f', 'e'] + ['a', 'a', 'd', 'a', 'f', 'g', 'a', 'a'] + ['d', 'd', 'a', 'a', 'bb', 'bb', 'e', 'e'] + ['a', 'a', 'd', 'a', 'f', 'g', 'a', 'a'] + ['f', 'g', 'a', 'a', 'f', 'g']; root = dict(a='a1', d='d2', f='f1', e='e2', g='g1', bb='bb1'); tail = dict(a=(0, 3, 5), d=(0, 3, 5), f=(0, 4, 7), e=(0, 4, 7), g=(0, 4, 7), bb=(0, 4, 7)); line = []
    for b, r in enumerate(plan[:42]): line += move(gal(root[r]), at(b)) + [[at(b) + 3 + .33 * i, .32, midi(root[r]) + s, .75] for i, s in enumerate(tail[r])]
    line = [e for e in line if e[0] < 164]; f_ = eq(sub(line, T, n, .8, .008, 2.), ('peak', 700, .8, 5), ('low', 2600)); m['bass'] = wide(f_); pickd = lambda k, d, v: eq(pluck(k, min(.8, d + .08), v, .985, .35), ('low', 3800)); m.struck('pick', pickd, go([[a, d, k + 12, v] for a, d, k, v in line]), .4)
    fuzz = lambda k, d, v: eq(drive(eq(pluck(k, min(1.6, d + .1), v, .998, .4), ('high', 160)) * 14, 2.2), ('high', 220), ('peak', 1500, .7, 4), ('low', 4600, .7)); riff = part("a3:.5 r:.25 a3:.25 c4:.5 d4:.5 eb4:.25 d4:.25 c4:.5 a3:.5 g3:.5 | a3:.5 r:.25 a3:.25 c4:.5 d4:.5 e4:1 r:1", 0, .8)
    m.struck('fuzz', fuzz, go([e for b in (4, 8, 12, 30, 36) for e in move(riff, at(b))] + [e for b in (2,) for e in move(riff, at(b))]), .4, .6); m.struck('scratch', lambda k, d, v: eq(pluck(k, .09, v, .9, .2), ('high', 500), ('band', 1900, .5)), go([[at(b) + .25 * i, .1, k, .5 + .3 * (i % 4 == 2)] for b in range(4, 40) for i in (2, 3, 6, 7, 10, 11, 14, 15) for k in (midi(root[plan[b]]) + 36, midi(root[plan[b]]) + 43)], 4), .25)
    # The band plays the headline. The organ reads the rest of it out.
    head = "r:.5 a4:.5! c5:.5 d5:.5 e5:1.5! d5:.5 | c5:.5 d5:.5 a4:2 r:1 | r:.5 d5:.5! f5:.5 g5:.5 a5:1.5! g5:.5 | e5:3 r:1 |"; h2 = "r:.5 a4:.5! c5:.5 d5:.5 e5:1.5! g5:.5 | a5:.5 g5:.5 e5:2 r:1 | c5:.5 c5:.5 f5:1 a5:1! g5:.5 f5:.5 | g#5:2 e5:1 r:1 |"; h3 = "f5:.5' f5:.5' a5:1! c6:1! a5:1 | g5:.5' g5:.5' b5:1! d6:1.5! b5:.5 | a5:3! r:1 | r:4 |"
    tune = part(head, at(4), .8) + part(h2, at(8), .8) + part(head, at(12), .82) + part(h3, at(16), .85) + part(head, at(28), .85) + part(h3, at(32), .88)
    for k, name, down in (('high', 'trumpetstac', 0), ('mid', 'trumpetstac', -5), ('bottom', 'bones', -12)): m.ring(k, name, go([[a, min(d, .5), q + down if k != 'mid' else max(x for x in range(q - 9, q - 2) if x % 12 in (9, 0, 2, 4, 7)), v] for a, d, q, v in tune], 7), 1, .05, 4.6, .9, .6, .02)
    m.sing('long', 'trombone', go([[a, d, q - 12, v * .7] for a, d, q, v in tune if d >= 1], 9), 1, .04, 3.6, up=.02, down=.08, wander=6); m.sing('long', 'muted', go([[a, d, q, v * .6] for a, d, q, v in tune if d >= 1], 9), .7, .04, 4, up=.02, down=.08, wander=6)
    hit = lambda b, o, c, v=.9: [m.ring('high', 'trumpetstac', [[at(b) + o, .4, x, v]], 1, .05, 4.8, .9, .5) for x in split(c)[1:]] + [m.ring('bottom', 'bones', [[at(b) + o, .4, split(c)[0], v]], 1, .05, 4.8, .9, .5)]
    for b, c in ((20, 'd3+a4+c5+f5'), (21, 'd3+a4+c5+f5'), (22, 'a3+g4+c5+e5'), (23, 'a3+g4+c5+e5'), (24, 'bb3+f4+a4+d5'), (25, 'bb3+f4+a4+d5'), (26, 'e3+g#4+d5+e5'), (27, 'e3+g#4+d5+g5')): hit(b, .0, c); hit(b, 1.5, c, .75)
    for b in (36, 37, 40): c = dict(f='f3+a4+c5+e5', g='g3+b4+d5+f5')[plan[b]] if plan[b] in 'fg' else 'a3+c5+e5+g5'; hit(b, 0, c); hit(b, 1.5, c, .8); hit(b, 2.5, c, .85)
    hit(41, 0, 'g3+b4+d5+f5'); hit(41, 1, 'g3+b4+d5+f5'); hit(41, 2, 'g#3+b4+d5+e5'); hit(41, 3, 'g#3+b4+d5+e5')
    solo = part("r:.5 d5:.25 f5:.25 a5:.5 c6:.5 a5:.25 f5:.25 d5:.5 r:1 | d6:.25 c6:.25 a5:.25 f5:.25 d6:.25 c6:.25 a5:.25 f5:.25 g5:.5 f5:.5 d5:1 | r:.5 e5:.25 g5:.25 a5:.25 c6:.25 d6:.25 eb6:.25 e6:1 c6:.5 a5:.5 | e6:.25 d6:.25 c6:.25 a5:.25 e6:.25 d6:.25 c6:.25 a5:.25 g5:.5 a5:.5 c6:1 | bb5:.25 d6:.25 f6:.25 d6:.25 bb5:.25 d6:.25 f6:.25 d6:.25 a6:1! f6:1 | f6:.5 d6:.5 bb5:.5 a5:.5 f5:.5 a5:.5 bb5:.5 d6:.5 | g#5:.25 b5:.25 d6:.25 e6:.25 g#5:.25 b5:.25 d6:.25 e6:.25 g6:1! f6:.5 e6:.5 | d6:.25 e6:.25 d6:.25 b5:.25 g#5:.25 b5:.25 g#5:.25 e5:.25 e6:2!", at(20), .8)
    for a, d, k, v in go(solo, 8): m.add('organ', organ(k, T(a + d) - T(a), v, (.8, .8, 1, .5, .2, .3, .1, .3), .4, .03), T(a), .3 * v)
    ch = dict(a='a3+c4+e4+g4', d='a3+c4+d4+f4', f='a3+c4+e4+f4', e='g#3+b3+d4+e4', g='g3+b3+d4+f4', bb='bb3+d4+f4+a4'); [m.add('pads', organ(x, T(3.8), .6, (.4, .3, 1, .4, .1, .2, 0, .1), .2, .05), T(at(b)), .12) for b in [*range(8, 20), *range(28, 42)] for x in split(ch[plan[b]])]
    play, done = kitman(m); play('K', 'x..x..x...x..x..', 2, 39, .9); play('S', '....x.......x...', 4, 37, .95); play('G', '.......o.o.....o', 4, 37, .7); play('H', 'xoxoxoxoxoxoxoxo', 4, 16, .9); play('H', 'xoxoxoxoxoxoxoxo', 28, 13, .9); play('R', 'x.xxx.xxx.xxx.xx', 20, 8, .9); play('c', 'o.xo..x.o.xo.xx.', 4, 37, .8); play('m', '..x...x...x...x.', 12, 29, .7)
    play('T', 'x.oxx.oxx.oxxxxx', 0, 4, .85); play('t', '.x....x...x..x.x', 0, 4, .7); [play('T', '........x.xxx...', b, 1, .9) for b in (7, 11, 19, 27, 35, 41)]; [play('t', '............xxxx', b, 1, .9) for b in (7, 11, 19, 27, 35, 41)]; [play('C', 'x...............', b, 1, .9) for b in (4, 12, 20, 28, 36)]; done(-19.5, 1.5, .1)
    z = 42; m.ring('high', 'trumpetstac', [[at(z), .8, midi(k), 1.] for k in ('c5', 'e5', 'a5')], 1, .1, 5, 1, .8); m.ring('bottom', 'bones', [[at(z), .8, midi(k), 1.] for k in ('a3', 'e4')], 1, .1, 5, 1, .8); m.sing('long', 'trombone', [[at(z), 5, midi(k), .8] for k in ('a2', 'e3', 'a3')], 1, .05, 3.4, up=.02, down=.8); [m.add('organ', organ(midi(k), 2.3, .8, (.8, .8, 1, .5, .3, .3, .1, .3), .4, .6), T(at(z)), .22) for k in ('a3', 'e4', 'a4', 'c5', 'e5')]; m.add('last', wide(sub([[at(z), 5, midi('a1'), .9]], T, n, .7, .01, 1.8)) * shape(n, .001)[:, None], 0); m.add('last', Recorded('cymbal').named('stick_f1')[0], T(at(z)), .5)
    spd = np.interp(clock(n), [T(at(b)) for b in (0, 20, 21, 27, 28, 42, 43)], [1., 1., 6.3, 6.5, 1.1, 1.1, 6.4]); m['organ'] = leslie(drive(m['organ'].mean(1) * 1.8, 1.7), spd); m['pads'] = leslie(m['pads'].mean(1), spd)
    m.level(bass=-20, pick=-28, fuzz=-25.5, scratch=-32, high=-20, mid=-23, bottom=-23, long=-25, organ=-21, pads=-29, last=-26); [m.ride(k, [(0, 0), (at(z), 0), (at(z) + 5, -22)]) for k in ('organ', 'long', 'last')]
    for k, p in dict(fuzz=-.45, scratch=.5, high=.15, mid=.05, bottom=-.1, long=.1).items(): m[k] = pan(narrow(m[k], .6), p)
    m['room'] = wet(m.sum('high', 'mid', 'bottom', 'long') + m['organ'] * .4 + m['fuzz'] * .3, room(1.1, 5600, .01, 54)) * .18; return m, dict(intro=16, outro=at(40), lean=.55)
