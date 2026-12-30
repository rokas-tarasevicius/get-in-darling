"""Flat 94: garage, jungle and dubstep from the twenty-first floor. Every record starts and ends with eight bars of mostly drums, on the grid, so the next one can be mixed in."""
from machines import *


def bars(text, first, times=1, vel=1., every=1, step=.25):
    """A drum pattern, from bar `first`, `times` times."""
    p = hits(text, 0, step, vel); return [e for i in range(times) for e in move(p, 4 * (first + i * every))]


def see_your_house():
    """Two-step in F minor. The hook is four notes and a view."""
    m = Mix(192, 132, 1.); T, n = m.T, m.n; s = lambda p, how=.24: swing(p, how)
    # Drums: the kick leaves out the third beat, which is the whole idea.
    k, sn, cl, rm = kick(49, 165, .2), snare(196, .085, .05, .9, .25), clap(.07), rim()
    A, B = 'X.........x.....', 'X......x..x...o.'
    for b in range(0, 48, 2):
        if b in (24, 26, 28): continue
        m.drum('kick', k, s(bars(A, b) + bars(B if b % 8 != 6 else 'X..x...x..x..x..', b + 1)))
    back = [b for b in range(48) if not 24 <= b < 30 and b > 1]
    m.drum('snare', sn, [e for b in back for e in bars('....X.......X...', b)]); m.drum('snare', cl, [e for b in back for e in bars('....x.......x...', b)], .5)
    m.drum('perc', rm, s([e for b in range(0, 48, 2) if not 24 <= b < 28 for e in bars('.......o.-.....o', b) + bars('..-....o.-....x-', b + 1)]), .5)
    hh = [hat(.026), hat(.03, .5), hat(.022, .7)]; op = hat(.12, .5)
    m.drum('hats', hh, loose(s([e for b in range(48) if not 24 <= b < 26 for e in bars('-.o-.-o-.-o-.-oo', b, vel=.9)]), 2, .12, 132), .55); m.drum('hats', op, s([e for b in range(4, 48) if not 24 <= b < 28 for e in bars('..x...x...x...x.', b, vel=.85)]), .5)
    m.drum('shaker', Recorded('shaker').named('Double'), loose(s([e for b in range(8, 44) if not 24 <= b < 28 for e in bars('o-x-o-x-o-x-o-x-', b)]), 3, .15, 132), .8)
    m.drum('snare', sn, s(bars('........x.x.xxXX', 23, vel=.8) + bars('x...x...x.x.xxxx', 31, vel=.7)), .7)
    # Harmony: four chords, no roots in the right hand.
    ch = {'Fm9': 'g3+ab3+c4+eb4', 'Dbmaj9': 'f3+ab3+c4+eb4', 'Bbm9': 'f3+ab3+c4+db4', 'C7': 'e3+bb3+eb4+ab4', 'Eb13': 'db3+f3+g3+c4', 'Abmaj9': 'g3+bb3+c4+eb4'}; loop = ['Fm9', 'Fm9', 'Dbmaj9', 'Dbmaj9', 'Bbm9', 'Bbm9', 'C7', 'C7']; lift = ['Dbmaj9', 'Eb13', 'Fm9', 'Abmaj9'] * 2
    prog = lambda b: (lift if 24 <= b < 32 else loop)[b % 8]
    keys = []
    for b in range(2, 46):
        c = ch[prog(b)]
        if 24 <= b < 32: keys += part(f'{c}:2.5? {c}:.5? r:.5 {c}:.5??', 4 * b)
        else: keys += part(f'r:.5 {c}:.25? r:.5 {c}:.5 r:1 {c}:.25? r:.5 {c}:.5?' if b % 2 == 0 else f'r:.75 {c}:.5 r:.75 {c}:.25? r:.25 {c}:.75 r:.75', 4 * b)
    m.struck('keys', rhodes, loose(s(keys), 4, .1, 132), .3)
    st = [(4 * b + o, .3, [midi(x) for x in ch[prog(b)].split('+')], v) for b in [*range(16, 24), *range(32, 42)] for o, v in ((1.5, .7), (2.75, .9), (3.5, .6))]
    for a, d, c, v in st:
        a = swing([[a]], .24)[0][0]; [m.add('organ', organ(x + 12, .16, v, (.0, .5, 1, .8, .5, .3, .1, .2), .4, .05, .06), T(a), .3 * v) for x in c]
    # The bass answers the drums, and lets them breathe.
    root = dict(Fm9='f1', Dbmaj9='db2', Bbm9='bb1', C7='c2', Eb13='eb2', Abmaj9='ab1'); five = dict(Fm9='c2', Dbmaj9='ab2', Bbm9='f2', C7='g2', Eb13='bb2', Abmaj9='eb2'); oct_ = dict(Fm9='f2', Dbmaj9='db3', Bbm9='bb2', C7='c3', Eb13='eb3', Abmaj9='ab2')
    bass = []
    for b in [*range(8, 24), *range(26, 46)]:
        c = prog(b); r, f, o = root[c], five[c], oct_[c]
        bass += part(f'{r}:.4! r:.35 {r}:.2 r:.55 {o}:.25? r:.75 {r}:.35! r:.4 {f}:.25 r:.5' if b % 2 == 0 else f'{r}:.4! r:.6 {o}:.2? r:.3 {f}:.35 r:.4 {r}:.45! r:.55 {o}:.25 {f}:.25 r:.25', 4 * b)
    m['bass'] = eq(np.stack([sub(s(bass), T, n, .5, .018, 1.7)] * 2, 1), ('peak', 160, .8, 1.5))
    # Chantelle, cut up. She sang one line, once, and he has had it for years.
    def cut(at, bits):
        for o, d, snd, note, v in bits: a = swing([[at + o]], .24)[0][0]; m.add('vox', vox(snd, midi(note), T(a + d) - T(a), v), T(a) - (.04 if snd[0] == 's' else 0))
    one = [(.0, .5, 'si', 'c5', .8), (.5, .75, 'ia', 'eb5', .9), (1.5, .25, 'A', 'c5', .6), (1.75, .25, 'A', 'bb4', .6), (2., 1., 'oa', 'ab4', .85), (3.5, .5, 'si', 'c5', .7)]; two = [(0., .75, 'ia', 'f5', .95), (1., .25, 'i', 'eb5', .6), (1.25, .25, 'A', 'c5', .6), (1.5, .5, 'A', 'bb4', .75), (2.5, 1.25, 'aou', 'c5', .85)]
    three = [(.0, .5, 'si', 'c5', .8), (.5, .75, 'ia', 'eb5', .9), (1.5, .5, 'si', 'eb5', .7), (2., .75, 'ia', 'g5', .95), (3., .25, 'A', 'f5', .7), (3.25, .5, 'A', 'eb5', .7)]; four = [(0., .5, 'he', 'f5', .9), (.75, .25, 'A', 'eb5', .6), (1., .5, 'A', 'c5', .7), (1.75, .25, 'e', 'bb4', .6), (2., 1.6, 'oua', 'ab4', .9)]
    for b in (12, 16, 20, 32, 36, 40): cut(4 * b, one); cut(4 * b + 4, two)
    for b in (18, 22, 34, 38): cut(4 * b, three); cut(4 * b + 4, four)
    for b in (6, 14, 44): cut(4 * b, one[:2])
    for i, (nt, d) in enumerate((('ab4', 6), ('c5', 2), ('bb4', 4), ('g4', 4), ('ab4', 6), ('eb5', 2), ('f5', 7))): m.add('long', vox('uo' if i % 2 else 'ou', midi(nt), T(d * .95), .7, 1.05, .2, .6, .3, .3), T(96 + sum((6, 2, 4, 4, 6, 2, 7)[:i])))
    for b in range(24, 32, 1): [m.add('pad', pad(midi(x) + 12, T(4), .6, 1500, .25, .6), T(4 * b), .16) for x in ch[prog(b)].split('+')]
    top = part('r:1 ab5:.5 g5:.5 eb5:1.5 r:.5 | r:1 f5:.5 eb5:.5 c5:2 | r:1 ab5:.5 bb5:.5 c6:1 bb5:.5 ab5:.5 | g5:3 r:1', 128) + part('r:1 ab5:.5 g5:.5 eb5:1.5 r:.5 | r:1 f5:.5 eb5:.5 f5:2 | r:1 db6:.5 c6:.5 ab5:1 f5:.5 ab5:.5 | bb5:1 ab5:.5 g5:2 r:.5', 144)
    m.struck('top', rhodes, loose(top, 5, .1, 132), .4)
    m.add('fx', wide(riser(T(8), 9000, 400)), T(120), .5); m.add('fx', crash(), T(32), .5); m.add('fx', crash(), T(128), .6); m.add('fx', wide(eq(siren(T(2), 500, 900, 3), ('low', 2400))), T(94), .35)
    # Mixing: how loud, where, and in what room.
    small, big = room(.55, 6500, .004, 5), room(2.4, 4200, .02, 6)
    m['hats'] = eq(m['hats'], ('low', 9500, .6)); m.level(kick=-19, snare=-20.5, hats=-29.5, shaker=-35, perc=-29, keys=-22, organ=-26, bass=-18.5, vox=-21, long=-25, pad=-27, top=-26, fx=-31)
    m['keys'] = sway(m['keys'], .7, .0016); m['vox'] = eq(m['vox'], ('high', 260), ('peak', 3000, .8, 2)); m['voxecho'] = echo(m['vox'], T(.75), .42, 2600) * .55 + wet(m['vox'] + m['long'] * 1.4, big) * .16
    m['air'] = wet(m['snare'] + m['perc'] * .8, small) * .22 + wet(m['keys'] * .6 + m['top'] + m['organ'] * .6 + m['pad'], big) * .12 + echo(m['top'], T(.75), .35) * .4
    for q in ('keys', 'pad', 'organ', 'voxecho', 'air'): m[q] = squeeze(m[q], -30, 3, .003, .14, m['kick'], 5)
    m['bass'] = squeeze(m['bass'], -28, 3, .002, .09, m['kick'], 6)
    m.ride('keys', [(8, -9), (30, 0), (190, 0)]); m['keys'][: int(T(32) * SR)] = sweep(m['keys'][: int(T(32) * SR)], np.linspace(500, 7000, int(T(32) * SR)), .8)
    return m, dict(bpm=132, beats=192, sung=('vox', 'long'))


def nans_kettle():
    """Speed garage in C minor. The drop comes when the kettle does."""
    m = Mix(192, 134, 1.); T, n = m.T, m.n; s = lambda p, how=.26: swing(p, how); on = lambda *r: [b for a, z in r for b in range(a, z)]; full = on((0, 15), (16, 31), (32, 48))
    m.drum('kick', kick(50, 170, .22, .4, 2.1), [e for b in full for e in bars('X...X...X...X...' if b % 8 != 7 else 'X...X...X...X.o.', b)])
    m.drum('snare', snare(205, .07, .045, .8, .3), [e for b in full if b > 1 for e in bars('....x.......x...', b)], .6); m.drum('snare', clap(.08), [e for b in full if b > 1 for e in bars('....X.......X...', b)], .9)
    m.drum('hats', [hat(.13, .45), hat(.15, .5)], [e for b in full if b > 3 for e in bars('..X...X...X...X.', b)], .7); m.drum('hats', [hat(.022), hat(.03, .5)], loose(s([e for b in full for e in bars('-o.-o-.o-o.--o.o', b)]), 2, .15, 134), .5)
    bo, co, cab = Recorded('bongo'), Recorded('conga'), Recorded('cabasa'); m.drum('perc', bo.named('BongoH_Hit1_v3', 'BongoH_HitMuted1_v2'), loose(s([e for b in full if b > 3 for e in bars('...x..-..x.-..x.' if b % 2 else '...x..-..x......', b)]), 4, .15, 134), .8)
    m.drum('perc', co.named('Tumba_HitN_v3', 'Conga_HitN_v3'), loose(s([e for b in full if b > 7 for e in bars('.......x..x....o', b)]), 4, .12, 134), .9); m.drum('perc', cab.named('.'), loose(s([e for b in on((8, 15), (16, 31), (32, 46)) for e in bars('o.-xo.-xo.-xo.-x', b)]), 3, .15, 134), .5); m.drum('perc', rim(), s([e for b in full if b % 4 == 3 for e in bars('.......o.o..o.xx', b)]), .5)
    m.drum('snare', snare(205, .05), s(bars('x...x...x...x...', 13, vel=.55) + bars('x.x.x.x.x.x.x.x.', 14, vel=.65) + bars('xxxxxxxxxxxx....', 15, vel=.8) + bars('xxxxxxxxxxxx....', 31, vel=.8)), .6)
    # The organ everybody had, and everybody still has.
    riff = part("r:.5 c4+eb4+g4:.25! r:.5 c4+eb4+g4:.25 r:.5 bb3+eb4+g4:.25! r:.25 c4+eb4+g4:.5 r:.5 g4:.25? bb4:.25? | r:.5 c4+f4+ab4:.25! r:.5 c4+f4+ab4:.25 r:.5 c4+f4+ab4:.25! r:.25 bb3+d4+g4:.5 r:1 |"
                "r:.5 c4+eb4+g4:.25! r:.5 c4+eb4+g4:.25 r:.5 bb3+eb4+g4:.25! r:.25 c4+eb4+g4:.5 r:.5 g4:.25? bb4:.25? | r:.5 ab3+c4+eb4:.25! r:.5 ab3+c4+eb4:.25 r:.5 g3+b3+f4:.25! r:.25 g3+b3+f4:.75 r:.75", 0, .8)
    for b in (8, 16, 20, 24, 32, 36, 40): m.struck('organ', lambda k, d, v: organ(k + 12, d, v, (.0, .2, 1, .85, .35, .45, .1, .25), .5, .06, .1), loose(s(move(riff, 4 * b)), 3, .08, 134), .3)
    m.struck('organ', lambda k, d, v: organ(k + 12, d, v, (.0, .2, 1, .85, .35, .45, .1, .25), .5, .06, .1), loose(s(move([e for e in riff if e[0] < 11.5], 48)), 3, .08, 134), .3)
    # The bass that sounds as if it is being poured.
    b1 = part('c2:.6! r:.4 c2:.25 r:.25 eb2:.5 f2:.25 eb2:.25 c2:.5! r:1 | g1:.25 bb1:.25 c2:.75! r:.75 c2:.25 r:.25 bb1:.5 g1:.5 r:.5', 0, .85); b2 = part('ab1:.6! r:.4 ab1:.25 r:.25 c2:.5 eb2:.25 c2:.25 ab1:.5! r:1 | g1:.6! r:.4 g1:.25 r:.25 b1:.5 d2:.5 f2:.5 eb2:.25 d2:.25 r:.5', 0, .85)
    line = [e for b in (16, 20, 24, 32, 36, 40) for e in move(b1, 4 * b) + move(b2 if b % 8 == 4 else b1, 4 * b + 8)]; line = [e for e in line if not 31 * 4 - .1 < e[0] < 128]
    m['bass'] = eq(wide(warp(s(line), T, n, (240, 2300), .15, .055, 2.4)), ('peak', 110, .8, 2)); m['bass2'] = np.zeros((n, 2)); hum = part('c2:3.5 r:.5 | c2:3.5 r:.5 | ab1:3.5 r:.5 | g1:3.5 r:.5', 32); m['bass2'] = wide(sub(hum, T, n, .3)) * .7
    for b, v in ((12, .6), (29, .8)): m.add('kettle', kettle(T(4 * b + (11 if b == 12 else 7)) - T(4 * b)), T(4 * b), v)
    for b in (15, 31): m.add('fx', eq(np.repeat(rim()[:, None], 2, 1), ('high', 900)), T(4 * b + 3.02), 1.2)  # click. It has boiled
    shout = lambda b, o, snd, k, d=.3, v=.8: m.add('vox', vox(snd, k, d, v, 1.0, .2, 3, .1), T(swing([[4 * b + o]], .26)[0][0]))
    for b in (16, 20, 24, 32, 36, 40):
        shout(b, 3.5, 'he', 67); shout(b + 1, 2.75, 'ou', 72, .2, .6); shout(b + 1, 3.25, 'ou', 70, .2, .6); shout(b + 3, 0, 'hei', 75, .55, .9)
        for i in range(6): shout(b + 3, 2.5 + i * .25, 'A', 63 - i, .1, .75 - i * .07)
    for b in (4, 28): m.add('fx', wide(eq(siren(T(3), 480, 980, 4), ('low', 2600))), T(4 * b), .3)
    for b in (16, 32): m.add('fx', crash(), T(4 * b), .7)
    small, big = room(.5, 6500, .003, 8), room(1.8, 4600, .015, 9); m['hats'] = eq(m['hats'], ('low', 9500, .6)); m['vox'] = eq(m['vox'], ('high', 320), ('peak', 2600, .8, 2))
    m.level(kick=-18.5, snare=-22, hats=-28.5, perc=-26.5, organ=-23, bass=-19.5, bass2=-27, kettle=-26, vox=-26.5, fx=-32); f = np.interp(clock(n), [T(32), T(60), T(64)], [450, 5200, 9000]); a = int(T(64) * SR); m['organ'][:a] = sweep(m['organ'][:a], f[:a], 1.1)
    m['air'] = wet(m['snare'] + m['perc'], small) * .18 + wet(m['organ'] + m['vox'] + m['kettle'] * .7, big) * .14 + echo(m['vox'] + m['organ'] * .2, T(.75), .45) * .4
    for q in ('organ', 'air', 'bass2'): m[q] = squeeze(m[q], -30, 4, .002, .13, m['kick'], 7)
    m['bass'] = squeeze(m['bass'], -28, 4, .002, .08, m['kick'], 7); return m, dict(bpm=134, beats=192)


class Break:
    """Eight bars of somebody playing the drums in 1971, chopped up and played too fast. Ours was never played by anybody: single hits from the kit, squashed on to tape and sped up."""
    def __init__(self, m, name='break', fast=1.14, seed=7):
        sn, bd, ht, cy = (Recorded(k) for k in ('snare', 'bassdrum', 'hat', 'cymbal')); quick = lambda x, f=fast, s=.5: np.stack([np.interp(np.arange(0, min(len(x), s * SR * f) - 1, f), np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
        thump = lambda x: eq(quick(x, fast, .2), ('high', 55), ('peak', 95, .8, 5), ('low', 5000)) * shape(len(quick(x, fast, .2)), .0005, down=.08)[:, None] * 1.1; k = [thump(x) for x in bd.named('v5', 'v7')]; b = kick(62, 120, .1, .5, 1.4)
        self.kit = dict(K=[x + .7 * np.pad(b, (0, max(0, len(x) - len(b))))[: len(x), None] for x in k], S=[quick(x) for x in sn.named('HitSN_v9')], G=[quick(x) for x in sn.named('HitSN_v3', 'HitSN_v5')], H=[quick(x, fast, .12) for x in ht.named('HitC_v3', 'HitC_v4', 'Close')], O=[quick(x, fast, .35) for x in ht.named('HitLoose')], R=[eq(quick(x, fast, .9), ('high', 500)) for x in cy.named('stick_mp', 'bell_mf')], C=[quick(x, fast, 2.2) for x in cy.named('stick_f1')])
        self.m, self.name = m, name
    def bar(self, b, **p):
        """bar(8, K='x.x.......xx....', S='....x.......x...')"""
        for k, t in p.items(): self.m.drum(self.name + '.' + k, self.kit[k], loose(bars(t, b), 3, .1, 165), dict(K=.95, S=.85, G=.5, H=.34, O=.4, R=.3, C=.5)[k])
    def tape(self, crunch=1.7, top=11500):
        """All the pieces on one track, much too loud, the way a sampler heard them."""
        ks = [k for k in self.m.stems if k.startswith(self.name + '.')]; x = sum(self.m.stems.pop(k) for k in ks); x = x + .3 * wet(x, room(.38, 7000, .002, 11)); x = squeeze(x * amp(-16 - loudness(x)), -20, 3.5, .006, .06); self.m[self.name] = eq(drive(x * 1.3, crunch), ('low', top, .7), ('peak', 210, .9, 2), ('peak', 3600, .8, 1.5))


GROOVE = [dict(K='x.x.......xx....', S='....X.......X...', G='.......o.o.....o', H='x.x.x.x.x.x.x.x.'), dict(K='x.x.......x.....', S='....X.........X.', G='.......o.o..o...', H='x.x.x.x.x.x.x.x.'), dict(K='x.x...x...xx....', S='....X.......X...', G='.......o.o.....o', H='x.x.x.x.x.x.x.x.'), dict(K='..x..x....x..x..', S='X...X..X....X...', G='.......-.o....oo', O='..........x.....', H='x.x.x.x.x...x.x.')]
CHOP = [dict(K='x..x..x...x.....', S='....X....X..X...', G='.o.....o......oo', H='x.x.x.x.x.x.x.x.'), dict(K='x.x....x..x..x..', S='....X.......X..X', G='.......o.o......', H='x.x.x.x.x.x.x.x.'), dict(K='x.....x...xx....', S='...X..X.....X...', G='.......o.o.....o', H='x.x.x.x.x.x.x.x.'), dict(K='x.x.......x.....', S='....X.X.X.XXXXXX', G='................', H='x.x.x.x.x.......')]


def twenty_one_floors():
    """Jungle in E minor for people who are sitting down. Everything slow is slow, and everything fast is very fast."""
    m = Mix(256, 168, 1.); T, n = m.T, m.n; br = Break(m); on = lambda *r: [b for a, z in r for b in range(a, z)]
    for b in on((2, 26), (32, 62)): g = (CHOP if b % 16 >= 12 or 48 <= b < 52 else GROOVE)[b % 4]; br.bar(b, **(g if b >= 6 else {k: v for k, v in g.items() if k in 'GH' or b > 3}))
    for b in on((8, 24), (32, 58)): br.bar(b, R='x...x...x...x...')
    for b in (8, 32, 48): br.bar(b, C='X...............')
    for b in on((26, 32)): br.bar(b, H='x...x...x...x.x.')
    br.tape(1.6, 12000)
    ch = [('e2', 'd4+f#4+g4+b4'), ('c2', 'd4+e4+g4+b4'), ('a1', 'c4+e4+g4+b4'), ('b1', 'd4+f#4+a4+c#5')]; chord = lambda b: ch[(b // 2) % 4]
    for b in range(0, 64, 2):
        for x in chord(b)[1].split('+'): m.add('pad', pad(midi(x), T(8) + .1, .7, 1700, .35, .8), T(4 * b), .17)
    # Long notes at the bottom, with a push into every other bar.
    bl = []
    for b in on((8, 24), (32, 60)):
        r = chord(b)[0]
        if b % 2 == 0: bl += part(f'{r}:2.5! r:.5 {r}:.75 r:.25', 4 * b)
        else: nx = chord(b + 1)[0]; bl += part(f'{r}:1.5 r:.5 {r}:.5 r:.5 {r}:.5 {nx}:.5?', 4 * b)
    m['bass'] = wide(sub(bl, T, n, .42, .05, 1.5))
    arp = lambda b: (lambda q: part(f'{q[0]}:.5? {q[2]}:.5 {q[3]}:.5 {q[1]}:.5? {q[3]}:.5 {q[2]}:1 r:.5', 4 * b, .6, 0))(chord(b)[1].split('+')); m.struck('keys', rhodes, loose([e for b in range(4, 62) for e in arp(b)], 8, .15, 168), .4)
    tune = part('r:1 b4:1 d5:1 e5:1 | f#5:3 e5:1 | d5:2 e5:.5 d5:.5 b4:1 | g4:3 r:1 | r:1 e5:1 g5:1 a5:1 | b5:3 a5:1 | f#5:2 a5:.5 f#5:.5 e5:1 | f#5:3 r:1', 0, .8)
    m.struck('lead', rhodes, loose([e for e in move(tune, 26 * 4 - 8) if 26 * 4 <= e[0] < 32 * 4] + move(tune, 40 * 4), 9, .08, 168), .5)
    for b, bits in ((16, (('uo', 'b4', 7), ('ou', 'd5', 4), ('oa', 'e5', 5), ('au', 'f#5', 8), ('u', 'e5', 7))), (32, (('uo', 'b4', 7), ('ou', 'd5', 4), ('oa', 'g5', 5), ('au', 'f#5', 8), ('u', 'e5', 7))), (48, (('uo', 'b4', 7), ('ou', 'd5', 4), ('oa', 'e5', 5), ('au', 'a5', 8), ('u', 'f#5', 7)))):
        at = 4 * b
        for snd, k, d in bits: m.add('vox', vox(snd, midi(k), T(d) * .97, .7, 1.04, .3, .8, .35, .35), T(at)); at += d
    fast = lambda b, k: [m.add('vox2', vox('ia', midi(k) + 12 * 0, T(.45), .7, 1.25, .1, 2, 0), T(4 * b + o), v) for o, v in ((0, .9), (.75, .7), (1.5, .8), (2.25, .5))]
    for b, k in ((14, 'd5'), (22, 'f#5'), (38, 'd5'), (46, 'f#5'), (54, 'a5')): fast(b, k)
    m.add('fx', wide(riser(T(16), 7000, 250)), T(112), .5); m.add('fx', wide(riser(T(16), 5000, 250)), T(16), .4)
    big = room(3.4, 5200, .02, 12); m.level(**{'break': -18.5, 'bass': -18.5, 'pad': -24, 'keys': -26, 'lead': -25, 'vox': -25, 'vox2': -29, 'fx': -34}); m['keys'] = sway(m['keys'], .5, .002)
    m['air'] = wet(m['vox'] * 1.3 + m['keys'] * .7 + m['lead'] + m['vox2'], big) * .2 + echo(m['vox2'] + m['lead'] * .6 + m['keys'] * .4, T(1.5), .5, 3200) * .5 + wet(m['break'], room(.8, 6000, .004, 13)) * .05
    for q in ('pad', 'air'): m[q] = squeeze(m[q], -34, 2.5, .004, .1, m['break'], 4)
    m.ride('pad', [(0, -30), (8, -6), (32, 0), (104, 3), (126, 3), (128, 0), (240, 0), (256, -30)]); return m, dict(bpm=168, beats=256, sung=('vox', 'vox2'))


def clothes_horse():
    """Jungle on top, dub underneath: the same record at two speeds. For Clement."""
    m = Mix(240, 164, 1.); T, n = m.T, m.n; br = Break(m, fast=1.18); on = lambda *r: [b for a, z in r for b in range(a, z)]
    for b in on((0, 7), (8, 23), (32, 47), (48, 60)): br.bar(b, **{k: v for k, v in (CHOP if b % 8 in (2, 3, 6, 7) else GROOVE)[b % 4].items()})
    for b in (7, 23, 47): br.bar(b, K='x.x.............', S='....X.X.........', G='.......o........')
    for b in (8, 32, 48): br.bar(b, C='X...............')
    for b in on((24, 32)): br.bar(b, H='..x...x...x...x.', G='.......o.......-')  # only the hats and a stick, while the dub is on its own
    m.drum('drop', kick(46, 90, .3, .2, 1.4), [e for b in range(24, 32, 2) for e in bars('X...............', b + 1)], .9); m.drum('drop', eq(Recorded('snare').named('stick_v1')[0], ('peak', 900, 1, 6)), [e for b in range(24, 32, 2) for e in bars('X...............', b + 1)], 1.3)
    br.tape(2., 11000)
    # Half the speed: two bars here are one bar there. Bass first, everything else is decoration.
    b1 = part('a1:2! r:1 a1:1 c2:1 r:.5 d2:.5 e2:1 r:1', 0, .9); b2 = part('d2:2! r:1 d2:1 c2:1 r:.5 a1:.5 g1:1 r:1', 0, .9); b3 = part('f1:2! r:1 f1:1 a1:1 r:.5 c2:.5 d2:1 r:1', 0, .9); b4 = part('e2:1.5! r:.5 d2:1 c2:1 b1:1.5 r:.5 e1:1 g1:1', 0, .9); ph = [b1, b2, b1, b4, b1, b2, b3, b4]
    m['bass'] = wide(sub([e for i, b in enumerate(range(8, 58, 2)) for e in move(ph[i % 8], 4 * b)], T, n, .3, .03, 1.9)); ch = ['a3+c4+e4', 'd4+f4+a3', 'a3+c4+e4', 'b3+e4+g4', 'a3+c4+e4', 'd4+f4+a3', 'a3+c4+f4', 'g#3+b3+e4']
    skank = [e for i, b in enumerate(range(8, 56, 2)) for o in (2, 6) for e in part(f"{ch[i % 8]}:.5' {ch[i % 8]}:.5'?", 4 * b + o)]
    m.struck('skank', lambda k, d, v: eq(pluck(k + 12, .3, v, .97, .5), ('high', 420)), loose(skank, 5, .08, 164), .5); m.struck('skank', lambda k, d, v: organ(k + 12, .12, v, (.0, .3, 1, .6, .3, .2, 0, 0), .3, .05), loose([e for e in skank if e[0] >= 128], 4, .08, 164), .12)
    tune = part('r:2 e5:2 | a5:3 g5:1 | e5:2 d5:1 c5:1 | d5:4 | r:2 e5:2 | a5:2 b5:1 c6:1 | b5:3 g5:1 | e5:4', 0, .75); second = part('r:2 c6:2 | b5:2 a5:2 | g5:1 a5:1 e5:2 | d5:3 r:1 | r:2 a5:2 | g5:2 e5:2 | f5:1 e5:1 d5:1 c5:1 | e5:4', 0, .75)
    for b, q in ((16, tune), (24, second), (40, tune), (48, second)): m.sing('melodica', 'melodica', loose(move(q, 4 * b), 12, .06, 164), 1, .05, 3.6, slide=.25, up=.012, wander=7)
    horn = lambda b, v=.8: [m.add('horn', .3 * sum(square(np.full(int(d * SR), f) * (1 - .06 * fall(clock(d * SR), .02))) for f in (466, 587, 698)) * shape(int(d * SR), .004, down=.05), T(4 * b) + o, v) for o, d in ((0, .09), (.15, .09), (.3, .75))]
    for b in (15, 31, 47): horn(b)
    for b in (4, 22, 38): m.add('siren', siren(T(8), 380, 1100, 1.4 if b != 22 else 5), T(4 * b), .6)
    for b, o, k in ((9, 2, 69), (13, 2, 72), (33, 2, 69), (37, 2, 72), (45, 2, 76)): m.add('vox', vox('hei', k, .3, .9, .92, .2, 4, 0), T(4 * b + o))
    m['siren'] = eq(m['siren'], ('low', 2200), ('high', 300)); m['horn'] = eq(m['horn'], ('high', 420), ('low', 5200)); m['melodica'] = sway(m['melodica'], 4.6, .0006, .006, .4); m.level(**{'break': -18.5, 'bass': -17.5, 'skank': -26, 'melodica': -23, 'horn': -29, 'siren': -33, 'vox': -29, 'drop': -25})
    spring = eq(room(1.9, 3600, .03, 14), ('peak', 1400, 1.2, 5)); m['dub'] = echo(m['skank'] + m['melodica'] * .45 + m['horn'] + m['vox'] * 1.2 + m['siren'] * .7 + m['drop'] * .4, T(1.5), .58, 2100, True, 12) * .55 + wet(m['skank'] + m['melodica'] * .8 + m['drop'] + m['horn'], spring) * .16
    m['bass'] = squeeze(m['bass'], -26, 2.5, .004, .1, m['break'], 3); m['dub'] = squeeze(m['dub'], -32, 2.5, .004, .12, m['break'], 5); m.ride('break', [(0, -4), (32, 0), (240, 0)]); return m, dict(bpm=164, beats=240)


def white_van():
    """Dubstep in G minor, in the rain, reversing."""
    m = Mix(192, 140, 1.); T, n = m.T, m.n; on = lambda *r: [b for a, z in r for b in range(a, z)]; s = lambda p, how=.3: swing(p, how)
    for b in on((0, 23), (24, 48)): m.drum('kick', kick(45, 130, .3, .35, 2.), s(bars(('X...............', 'X.....x...x.....', 'X...............', 'X..x......x...o.')[b % 4], b)))
    sn = snare(172, .16, .08, 1.1, .2); m.drum('snare', sn, [e for b in on((2, 23), (24, 47)) for e in bars('........X.......', b)]); m.drum('snare', clap(.12), [e for b in on((8, 23), (24, 47)) for e in bars('........x.......', b)], .6)
    m.drum('hats', [hat(.024), hat(.035, .4), hat(.02)], loose(s([e for b in on((0, 23), (24, 47)) for e in bars(('o.-o.-o...o-.o-.', '..o-.oo.-.o..-oo')[b % 2], b)]), 4, .15, 140), .6); m.drum('hats', hat(.16, .4), s([e for b in on((8, 23), (24, 44)) for e in bars('......x.......x.' if b % 2 else '..............x.', b)]), .5); m.drum('perc', rim(), s([e for b in on((4, 23), (24, 46)) for e in bars('...o..-....o.-..' if b % 2 else '.....o....-..o..', b)]), .5)
    root = ['g1', 'g1', 'eb2', 'd2']; line, speed = [], []
    for b in on((8, 23), (24, 44)):
        r = root[(b // 2) % 4]; line += part(f'{r}:2.75! r:.25 {r}:.75 r:.25' if b % 2 == 0 else f'{r}:1.5! {("bb1", "bb1", "g2", "f#2")[(b // 2) % 4]}:.75 {r}:1 r:.75', 4 * b); speed += [(4 * b, (1, 2, 3, 1.5)[b % 4]), (4 * b + 2, (2, 3, 4, 6)[b % 4])]
    m['bass'] = wide(wobble(line, T, n, sorted(speed), 100, 1250)); ch = ['g3+bb3+d4+a4', 'g3+bb3+d4+f4', 'g3+bb3+eb4+d4', 'f#3+a3+c4+eb4']
    for b in range(4, 46, 2):
        for x in ch[(b // 2) % 4].split('+'): m.add('chord', stab([midi(x)], .35, .7, 1900, 1.4, .16), T(4 * b + (1.5 if b % 4 else 3.5)), .4); m.add('pad', pad(midi(x), T(8), .5, 900, 1.2, 1.4), T(4 * b), .14)
    wood = part('r:1 d5:1 f5:.5 g5:1.5 | bb5:1 a5:.5 g5:.5 f5:.5 d5:1.5 | r:1 eb5:1 g5:.5 bb5:1.5 | a5:3 r:1', 0, .6); wood2 = part('r:1 g5:1 bb5:.5 c6:1.5 | d6:2 c6:.5 bb5:.5 g5:1 | r:.5 bb5:.5 a5:.5 g5:1 f5:.5 eb5:1 | d5:3.5 r:.5', 0, .6)
    for b, q in ((4, wood), (16, wood2), (20, wood), (28, wood2), (36, wood), (40, wood2)): m.sing('flute', 'flute', loose(move(q, 4 * b, -12 if b in (20,) else 0), 14, .06, 140), 1, .06, 2.6, slide=.35, wander=9)
    beep = .5 * square(np.full(int(.24 * SR), 1180.), 0) * shape(int(.24 * SR), .003, down=.01)  # stand clear
    for b in (0, 1, 2, 3, 7, 23, 44, 45, 46, 47): [m.add('beep', beep, T(4 * b + o), .5) for o in ((1, 3) if b not in (23,) else (0, 1, 2, 3))]
    r = np.random.default_rng(5); rain = eq(r.normal(size=(n, 2)), ('high', 900), ('low', 6500)) * .05; drops = np.zeros((n, 2))
    for _ in range(900): i = r.integers(0, n - 4000); f = r.uniform(900, 3800); l = r.integers(300, 1600); drops[i:i + l] += (np.sin(TAU * f * clock(l) * (1 + 6 * clock(l))) * fall(clock(l), .006))[:, None] * r.uniform(.02, .14) * np.array([r.random(), r.random()])
    m['rain'] = rain + drops + eq((r.random((n, 2)) < 8e-5) * r.normal(size=(n, 2)) * 1.5, ('low', 5000), ('high', 700)); m.add('fx', wide(riser(T(16), 4000, 150)), T(16), .5); m.add('fx', wide(riser(T(4), 6000, 300)), T(92), .5); [m.add('fx', crash(3.2), T(4 * b), .5) for b in (8, 24)]
    dark, big = room(.7, 5200, .006, 15), room(3.0, 3600, .025, 16); m['beep'] = eq(m['beep'], ('low', 2600), ('band', 1250, .8)); m['hats'] = eq(m['hats'], ('low', 9500, .6)); m.level(kick=-19.5, snare=-20, hats=-30, perc=-31, bass=-17.5, chord=-26, pad=-28, flute=-24, beep=-36, rain=-38, fx=-34)
    m['air'] = wet(m['snare'], big) * .12 + wet(m['perc'] + m['hats'] * .5, dark) * .3 + wet(m['flute'] + m['chord'] * .7 + m['beep'], big) * .2 + echo(m['chord'] + m['flute'] * .5 + m['perc'] * .7 + m['beep'], T(.75), .55, 2300, True, 10) * .6
    m['bass'] = squeeze(m['bass'], -27, 4, .002, .1, m['kick'], 6); [m.__setitem__(q, squeeze(m[q], -32, 3, .003, .15, m['kick'] + m['snare'], 5)) for q in ('air', 'pad')]; return m, dict(bpm=140, beats=192)
