"""Boats and what floats in the Thames, on top of the landmark kit (`tools/assets/landmarks/lib.py`).

Frame of every model: metres, +y is the bow, +x is starboard, z = 0 is the water she floats on. Three levels of detail; `k.pick(near, mid, far)`.
Materials are finishes that `src/view/river/paint.ts` knows by name. Those in PAINTED take the colour of `k.tint`.
  gloss, matt   painted steel or wood, shiny or flat      accent, accent2   the colour this boat was given in the game
  deck wood     underfoot                                 rubber steel chrome rope
  glass         a window, dark by day, lit at night       skylight          glass roof
  lamp          a light that is always on after dark      strip             warm light under a roof    disco   party lights    blue   police light
  person        somebody: k.person() draws them           sail oar
"""
import sys, os, math, random
from math import sin, cos, pi, radians, hypot, atan2
from pathlib import Path
from types import SimpleNamespace
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'landmarks'))
import lib
from lib import Kit, bpy, np, linear, unit, ccw, offset, _glb, shutil, subprocess

PAINTED = {'gloss', 'matt', 'deck', 'lamp', 'sail', 'person', 'cloth'}
lib.MATERIALS |= PAINTED | {'accent', 'accent2', 'wood', 'rubber', 'steel', 'chrome', 'rope', 'glass', 'skylight', 'strip', 'disco', 'blue', 'oar'}
lib.TINTED |= PAINTED
WHITE, NAVY, BLACK, RED, GREY = '#eceae2', '#16264a', '#17181a', '#a3221c', '#8d9294'
MODELS = {}


def model(name, size, budget=(40_000, 9_000, 1_400)):
    def add(f): MODELS[name] = (f, size, budget); return f
    return add


class Boat(Kit):
    seats = 0
    # ------------------------------------------------ the hull

    def shell(self, st, bands, bottom=-.7, power=1.35, x=0., deck=None, bulwark=0., transom=None, deck_drop=0., rail=None):
        """A hull from stations stern to bow: (y, half beam at the water, half beam at the rail, height of the rail, how far the rail leans forward).
        bands: (material, colour, top) from the bottom up; top is a height, or None for the rail, or a negative number for that far below the rail."""
        st = [tuple(s) + (0.,) * (5 - len(s)) for s in st]
        if self.lod == 2 and len(st) > 6: st = [st[0], *st[1:-1][::max(1, len(st) // 5)], st[-1]]
        def at(i, z):
            y, bw, bd, h, lean = st[i]; u = max(0., min(1., z / max(.05, h))); b = bw + (bd - bw) * u ** power
            if z < 0: b = bw * (1 - .55 * (z / bottom) ** 2)
            return b, y + lean * u
        lo = bottom
        for mat, colour, top in bands:
            hi = [s[3] if top is None else s[3] + top if top < 0 else min(top, s[3]) for s in st]
            n = self.pick(3, 2, 1) if top is None or top < 0 else 1; low = [min(lo if isinstance(lo, (int, float)) else lo[i], hi[i]) for i in range(len(st))]
            with self.tint(colour or WHITE):
                for s in (1, -1):
                    P = [[(lambda b, y, z: (x + s * b, y, z))(*at(i, low[i] + (hi[i] - low[i]) * j / n), low[i] + (hi[i] - low[i]) * j / n) for i in range(len(st))] for j in range(n + 1)]
                    self.grid(mat, P, flip=s < 0, angle=28)
            if top is None or top < 0 or True: lo = hi
        y, bw, bd, h, lean = st[0]
        if bd > .05:
            with self.tint(transom or bands[-1][1] or WHITE): self.poly(bands[-1][0], [(x + bd, y, h), (x - bd, y, h), (x - bw * .45, y, bottom), (x + bw * .45, y, bottom)])
        if deck:
            edge = [(x + s[2] - bulwark, s[0] + s[4] - (.25 if i == len(st) - 1 and bulwark else 0), s[3] - deck_drop) for i, s in enumerate(st)]; ring = edge + [(2 * x - a, b, c) for a, b, c in edge[::-1] if abs(a - x) > .02]
            with self.tint(deck): self.poly('deck', ring)
            if bulwark and self.lod < 2:
                top = [(x + s[2], s[0] + s[4], s[3]) for s in st]
                with self.tint(rail or bands[-1][1] or WHITE):
                    for s in (1, -1):
                        o, i_ = [(x + s * (a - x), b, c) for a, b, c in top], [(x + s * (a - x), b, c) for a, b, c in edge]
                        self.grid(bands[-1][0], [[(a, b, c + deck_drop) for a, b, c in i_], o] if s > 0 else [o, [(a, b, c + deck_drop) for a, b, c in i_]], angle=20)
                        if deck_drop: self.grid(bands[-1][0], [i_, [(a, b, c + deck_drop) for a, b, c in i_]], flip=s > 0, angle=20)
        return st

    def plan(self, pts, mirror=True):
        """Outline from its starboard half, stern to bow."""
        return pts + [(-a, b) for a, b in pts[::-1] if abs(a) > .02]

    def slab(self, mat, half, z, bevel=0., skip=''):
        self.prism(mat, self.plan(half), z, bevel=bevel, skip=skip, angle=25)

    def house(self, half, z0, z1, lean=0., wall='gloss', colour=WHITE, glass=None, roof=None, over=.2, thick=.12, bars=1.3, front=None):
        """A deckhouse round a plan outline with a band of windows: glass=(from, to) as heights. lean pulls the top in."""
        r = self.plan(half); top = [(a * (1 - lean / max(1, abs(a))) if abs(a) > .1 else a, b - (lean * (front or 1.6) if b > max(q[1] for q in half) - 1.2 else -lean * .2 if b < min(q[1] for q in half) + .6 else 0)) for a, b in r]
        lerp = lambda u: [(a + (c - a) * u, b + (d - b) * u, z0 + (z1 - z0) * u) for (a, b), (c, d) in zip(r, top)]
        cuts = [0, 1] if not glass else [0, (glass[0] - z0) / (z1 - z0), (glass[1] - z0) / (z1 - z0), 1]
        for j, (u, v) in enumerate(zip(cuts, cuts[1:])):
            if v - u < 1e-3: continue
            pane = bool(glass) and j == 1
            if not pane:
                with self.tint(colour): self.grid(wall, [lerp(u), lerp(v)], closed=True, angle=22)
                continue
            lo, hi = lerp(u), lerp(v); n = len(r)
            for i in range(n):
                a, b, c, d = lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]; L = hypot(b[0] - a[0], b[1] - a[1]); m = max(1, round(L / bars)) if self.lod < 2 else 1; mix = lambda p, q, t: tuple(p[k] + (q[k] - p[k]) * t for k in range(3))
                for q in range(m):
                    t0, t1 = q / m, (q + 1) / m; self._quads('glass', [[mix(a, b, t0), mix(a, b, t1), mix(d, c, t1), mix(d, c, t0)]], win=self.fresh())
                    if self.lod == 0 and L > .7 or self.lod == 1 and q == 0 and L > 1.5:
                        e = mix(a, b, t0), mix(d, c, t0); nx, ny = (b[1] - a[1]) / L, -(b[0] - a[0]) / L; w = .045 if self.lod == 0 else .07
                        with self.tint(colour): self._quads(wall, [[tuple(np.add(e[0], (nx * .025 - ny * -w, ny * .025 + nx * -w, 0))), tuple(np.add(e[0], (nx * .025 + ny * -w, ny * .025 - nx * -w, 0))), tuple(np.add(e[1], (nx * .025 + ny * -w, ny * .025 - nx * -w, 0))), tuple(np.add(e[1], (nx * .025 - ny * -w, ny * .025 + nx * -w, 0)))]])
        if roof:
            with self.tint(roof): self.prism('gloss', offset([(a, b) for a, b in top], over), (z1, z1 + thick), skip='' if self.lod < 2 else 'bottom', bevel=.03, angle=25)

    def fresh(self): self._ids += 1; return self._ids

    # ------------------------------------------------ fittings

    def rail(self, path, z=0., h=1., mat='chrome', closed=False, mid=1, post=1.5, r=.02):
        """Tubular rails with posts; path of (x, y) or (x, y, z)."""
        if self.lod == 2: return
        p = [(*q, z) if len(q) == 2 else (q[0], q[1], q[2] + z) for q in path]
        if self.lod == 1: mid, r = 0, .03
        for j in range(mid + 1): self.tube(mat, [(a, b, c + h * (1 - j / (mid + 1))) for a, b, c in p], r, n=self.pick(5, 3, 3), closed=closed, caps=False)
        q = p + [p[0]] if closed else p
        for a, b in zip(q, q[1:]):
            L = math.dist(a, b); n = max(1, round(L / (post if self.lod == 0 else post * 2)))
            for i in range(n + (b is q[-1] and not closed)):
                t = i / n; c = [a[k] + (b[k] - a[k]) * t for k in range(3)]; self.tube(mat, [c, (c[0], c[1], c[2] + h)], r, n=self.pick(4, 3, 3), caps=False)

    def ring(self, x, y, z, side=1, face='x'):
        """A lifebuoy."""
        if self.lod: return
        n = 10
        for part, colour in ((0, '#e2531c'),):
            with self.tint(colour):
                pts = [(x + (.0 if face == 'x' else .3 * cos(2 * pi * i / n)), y + (.3 * cos(2 * pi * i / n) if face == 'x' else 0), z + .3 * sin(2 * pi * i / n)) for i in range(n)]; self.tube('matt', pts, .07, n=5, closed=True)

    def raft(self, x, y, z, along=True):
        """A liferaft in its white barrel."""
        if self.lod == 2: return
        d = (0, .55, 0) if along else (.55, 0, 0)
        with self.tint('#e9e8e4'): self.tube('gloss', [(x - d[0], y - d[1], z + .3), (x + d[0], y + d[1], z + .3)], .3, n=self.pick(10, 6, 4))

    def lamp(self, x, y, z, colour='#fff3dc', r=.09):
        with self.tint(colour): self.ball('lamp', r * self.pick(1, 1.4, 1.9), x, y, z, n=self.pick(6, 4, 4))

    def nav(self, x, y, z, mast=None, stern=None):
        """Red to port, green to starboard, white on the mast and astern."""
        self.lamp(-x, y, z, '#ff1808'); self.lamp(x, y, z, '#06e04a')
        if mast: self.lamp(*mast)
        if stern: self.lamp(*stern)

    def bollards(self, spots):
        if self.lod: return
        for x, y, z in spots:
            with self.tint(BLACK):
                for d in (-.18, .18): self.tube('gloss', [(x, y + d, z), (x, y + d, z + .32)], .07, n=7)

    def tyres(self, path, every=1.4, r=.38, z=None):
        """Old lorry tyres along the side."""
        if self.lod == 2: return
        for a, b in zip(path, path[1:]):
            L = math.dist(a, b); n = max(1, round(L / every)); nx, ny = (b[1] - a[1]) / L, -(b[0] - a[0]) / L
            for i in range(n):
                t = (i + .5) / n; x, y, h = (a[k] + (b[k] - a[k]) * t for k in range(3)); m = self.pick(9, 5, 4); pts = [(x + nx * .1 + (b[0] - a[0]) / L * r * cos(2 * pi * j / m), y + ny * .1 + (b[1] - a[1]) / L * r * cos(2 * pi * j / m), h - r + r * sin(2 * pi * j / m)) for j in range(m)]; self.tube('rubber', pts, .11, n=self.pick(5, 3, 3), closed=True)

    def bench(self, x, y, z, w, yaw=0., colour='#2c4a86'):
        """A row of seats across, facing the bow, for two to six people."""
        with self.at(x, y, z, yaw=yaw):
            if self.lod < 2:
                with self.tint(colour): self.box('matt', (-w / 2, w / 2), (-.22, .22), (.36, .45), skip='bottom' if self.lod else ''); self.box('matt', (-w / 2, w / 2), (-.27, -.21), (.45, .92))
            n = max(1, int(w / .52))
            for i in range(n): self.person((i + .5) * w / n - w / 2, .02, .44, sit=True)

    # ------------------------------------------------ people

    def person(self, x, y, z, yaw=0., sit=False, lean=0., crew=False):
        """Somebody. The game shows as many as there are passengers, and gives them their clothes. yaw 0 looks to the bow."""
        Boat.seats += 0; self.seats = getattr(self, 'seats_', 0); n = self.seats_ = getattr(self, 'seats_', 0) + 1
        rng = random.Random(n * 7919); turn, who, tall = (0. if crew else rng.uniform(.02, .98)), rng.random(), rng.uniform(.92, 1.06); part = lambda p: self._set(_tint=(turn, who, p))
        if self.lod == 2 and n % 2: return    # from afar every other one, a little wider
        with self.at(x, y, z, yaw=yaw + rng.uniform(-14, 14)), self.soot(1.):
            s = tall; hip = 0. if sit else .86 * s; sh = hip + .5 * s; w = self.pick(1, 1, 1.3)
            if self.lod == 2:
                with part(.5): self.box('person', (-.24, .24), (-.14, .14), (0 if not sit else -.02, sh + .06), skip='bottom')
                with part(0.): self.box('person', (-.1, .1), (-.1, .1), (sh + .07, sh + .32), skip='bottom')
                return
            m = self.pick(7, 4, 4); ell = lambda a, b, h, dy=0.: [(a * cos(2 * pi * i / m + pi / m), dy + b * sin(2 * pi * i / m + pi / m), h) for i in range(m)]
            with part(.75):
                if sit:
                    for q in (-.1, .1): self.tube('person', [(q, -.02, .07), (q * 1.2, .42, .09), (q * 1.2, .46, -.34)], self.pick(.085, .1, .1), n=self.pick(5, 3, 3))
                else:
                    st = rng.uniform(.05, .13)
                    for q in (-1, 1): self.tube('person', [(q * st, q * .03, 0), (q * .09, 0, .45 * s), (q * .085, 0, .88 * s)], [.06, .075, .095], n=self.pick(5, 3, 3))
            with part(.5):
                f = .1 * (lean or 0); self.loft('person', [ell(.165 * w, .115, hip - .04), ell(.17 * w, .12, hip + .2, f * .4), ell(.215 * w, .125, sh - .04, f), ell(.08, .07, sh + .07, f)], angle=80)
                if self.lod == 0:
                    for q in (-1, 1):
                        e = (q * .27, .1 + f, sh - .3) if rng.random() < .5 or lean else (q * .26, -.02, sh - .33); hnd = (q * .2, .36 + f, sh - .32) if lean or e[1] > .05 else (q * .25, .03, sh - .6); self.tube('person', [(q * .2, f, sh - .03), e, hnd], [.055, .05, .04], n=4)
            with part(0.): self.ball('person', .108 * s, 0, .02 + f, sh + .2, n=self.pick(7, 4, 4), squash=1.18)
            if self.lod == 0:
                with part(.25): self.lathe('person', [(.118, -.02), (.121, .06), (.075, .135), (0, .15)], 0, -.012 + f, sh + .2, n=7, angle=80)

    def crowd(self, path, every=.75, z=0., inward=False, lean=.8, chance=1.):
        """People along a rail, most of them looking out."""
        rng = random.Random(len(path) * 31 + int(abs(path[0][1]) * 10))
        for a, b in zip(path, path[1:]):
            L = math.dist(a, b); n = int(L / every); out = math.degrees(atan2(b[1] - a[1], b[0] - a[0])) - 90
            for i in range(n):
                t = (i + rng.uniform(.25, .75)) / max(1, n); q = rng.random()
                if q > chance: continue
                self.person(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z, yaw=out - 90 + (180 if inward else 0) + rng.choice((0, 0, 0, 25, -30, 150)), lean=lean)


def build(names):
    out = Path(os.environ.get('BL_OUT') or HERE / 'glb'); out.mkdir(parents=True, exist_ok=True); raw = Path('/tmp/get-in-darling-river'); raw.mkdir(exist_ok=True)
    for name in names or MODELS:
        f, size, budget = MODELS[name]; bpy.ops.wm.read_factory_settings(use_empty=True); kits, levels = [], []
        for lod in range(3):
            k = Boat(lod, SimpleNamespace(size=size)); f(k); kits.append(k); levels.append(k.finish(levels[0] if lod and not lib.DRAFT else None))
        n = [len(l['']['f']) for l in levels]; print(f'{name:12} triangles', *(f'{a}{"!" if a > b else ""}' for a, b in zip(n, budget)), ' people', getattr(kits[0], 'seats_', 0))
        g = raw / f'{name}.glb'; _glb(g, levels, kits); subprocess.run([shutil.which('node') or 'node', str(HERE.parent / 'landmarks/pack.mjs'), str(g), str(out / f'{name}.glb')], check=True)
