/** The one-offs people know by sight: cab shelter, Underground stairs, statues, fountains, Eros. */
import type { Geo } from '../kit/geo';
import type { MatDef, RGB } from '../kit/mats';
import { Rng } from '../kit/rng';
import { block, body, bv, clamp, disc, faceted, foot, glow, lerp, limb, noise, panel, PI, sheet, skin, spline, sst, TAU, turn, type Lod, type V2, type V3, type V4, type V5 } from './furniture-b-kit';

const WARM: RGB = [1, .54, .19];

/** Cabmen's shelter: a Victorian green timber hut no bigger than a horse and cart. */
export function cabShelter(g: Geo, lod: Lod): void {
  const L = 2.95, W = 1.08, EV = 2.26, RG = 3.04, i0 = g.nv, r = new Rng(1875), grn = (k = 1, o: Omit<MatDef, 'layer'> = {}): Geo => g.layer('wood-paint', { tint: [.015 * k, .068 * k, .039 * k], rough: .55, dirt: .3, ...o });
  const slope = Math.atan2(RG - EV, W + .24);
  if (lod === 2) {
    grn(.74); g.box(-L, 0, -W, L, 1.1, W, 51); g.box(-L, 1.8, -W, L, EV, W, 51); g.box(0, 1.8, W, L * 2 / 3, 1.98, W + .7, 28); g.mat('iron-black'); g.box(-2.02, 2.5, -.52, -1.88, 3.55, -.38, 51); for (const s of [0, 1]) { g.push().rotY(s * PI); glow(g, WARM, (_, t) => .045 + .09 * t, -L, 1.1, L, 1.8, W, 1, 1, 'always', false, .16); g.push().rotY(PI / 2); glow(g, WARM, (_, t) => .04 + .07 * t, -W, 1.1, W, 1.8, L, 1, 1, 'always', false, .16); grn(.74); g.poly([[-W, EV, L], [W, EV, L], [0, RG, L]]); for (const x of [-W / 3, W / 3]) g.rect(x - .06, 1.1, x + .06, 1.8, L + .015); g.pop(); grn(.74); for (let k = 1; k < 6; k++) if (s || k !== 4) g.rect(-L + k * L / 3 - .06, 1.1, -L + k * L / 3 + .06, 1.8, W + .015); g.layer('slate', { tint: [.5, .53, .4] }); g.poly([[-L - .2, EV - .06, W + .24], [L + .2, EV - .06, W + .24], [L + .2, RG, 0], [-L - .2, RG, 0]]); grn(.6); g.poly([[-.65, 2.8, .33], [.65, 2.8, .33], [.65, 3.2, .33], [-.65, 3.2, .33]]); g.layer('slate', { tint: [.5, .53, .4] }); g.poly([[-.8, 3.18, .45], [.8, 3.18, .45], [.55, 3.45, 0], [-.55, 3.45, 0]]); g.pop(); }
    return;
  }
  g.mat('granite', { tint: [.6, .6, .6] }); bv(g, lod, -L - .06, 0, -W - .06, L + .06, .09, W + .06, .012);
  // one wall in its own frame: half length h, face at z = d, `n` bays, `open` bays left out for the hatch or door
  const wall = (h: number, d: number, n: number, open: readonly number[], door: number): void => {
    const b = h * 2 / n, X = (k: number): number => -h + k * b;
    for (let k = 0; k <= n; k++) { if (open.length > 1 && k === open[1]) { grn(); bv(g, lod, X(k) - .04, .09, d - .05, X(k) + .04, 1.06, d + .012, .006); bv(g, lod, X(k) - .04, 1.82, d - .05, X(k) + .04, EV, d + .012, .006); continue; } grn(); bv(g, lod, X(k) - .045, .09, d - .06, X(k) + .045, EV, d + .014, .007); }
    grn(1.05); bv(g, lod, -h, 2.14, d - .06, h, EV, d + .022, .007, true); bv(g, lod, -h, 1.79, d - .06, h, 1.865, d + .018, .007, true); if (door < 0) { bv(g, lod, -h, .09, d - .06, h, .25, d + .02, .007); bv(g, lod, -h, 1.03, d - .06, h, 1.115, d + .026, .008, true); }
    for (let k = 0; k < n; k++) {
      const a = X(k) + .045, c = X(k + 1) - .045, m = (a + c) / 2, w = c - a;
      if (k === door) { // half-glazed door
        grn(.92); g.rect(a, .09, c, 1.12, d - .03); panel(g, a + .09, .2, c - .09, .98, d - .029, .03, -.01); g.rect(a, 1.12, a + .09, 1.79, d - .03); g.rect(c - .09, 1.12, c, 1.79, d - .03); steam(a + .09, 1.12, c - .09, 1.79, d - .045, 2, 3); g.mat('brass', { metal: .7 }); g.sphere(c - .05, 1.02, d + .01, .024, lod ? 5 : 10); grn(); g.mat('iron-black'); if (!lod) { g.rect(a, .1, a + .006, 1.79, d - .0285); g.rect(c - .006, .1, c, 1.79, d - .0285); }
      } else {
        // lower panels: two, raised and fielded
        grn(.95); g.rect(a, .25, c, 1.03, d - .026); if (door >= 0) { grn(); bv(g, lod, a, .09, d - .05, c, .25, d + .018, .006); bv(g, lod, a, 1.03, d - .05, c, 1.115, d + .022, .006, true); }
        grn(); if (!lod) { g.box(m - .03, .25, d - .03, m + .03, 1.03, d, 19); for (const [p, q] of [[a, m - .03], [m + .03, c]]) { panel(g, p + .02, .275, q - .02, 1.005, d - .0255, .022, -.012); } } else g.rect(m - .03, .25, m + .03, 1.03, d);
        if (!open.includes(k)) { steam(a, 1.115, c, 1.79, d - .04, w > .7 ? 4 : 3, 3); }
      }
      // pierced vents over the windows: dark trefoils in a sunk board
      grn(.9); panel(g, a, 1.865, c, 2.14, d, .018, .016); g.mat('black-rubber', { tint: [.003, .006, .004] }); g.ao = .12; const q = Math.max(1, Math.round(w / .27)); for (let i = 0; i < q; i++) { const x = lerp(a, c, (i + .5) / q); if (lod) disc(g, x, 2.0, d - .0145, .055, 5); else { for (const [u, v2] of [[0, .034], [-.032, -.016], [.032, -.016]]) disc(g, x + u, 2.0 + v2, d - .0145, .031, 7); } } g.ao = 1;
    }
  };
  // small panes, steamed up, with the lamps and shapes behind them only guessed at
  const steam = (x0: number, y0: number, x1: number, y1: number, z: number, nx: number, ny: number): void => {
    const s = r.i(1, 99), who = !lod && x1 - x0 > .7 && s % 2 > 0, cx = .3 + (s % 5) * .1, W2 = x1 - x0, H2 = y1 - y0;
    const man = (u: number, t: number): number => (who ? 1 - .8 * Math.max(Math.exp(-(((u - cx) * W2 / .1) ** 2) - ((t - .56) * H2 / .13) ** 2), Math.exp(-(((u - cx) * W2 / .21) ** 4)) * sst(.46, .26, t)) : 1); glow(g, WARM, (u, t) => clamp(.075 + .13 * noise(u * 2.6, t * 2.2, 0, s) + .12 * t - .05 * sst(.4, 0, t), .012, .3) * man(u, t), x0, y0, x1, y1, z, lod ? 2 : who ? 10 : 4, lod ? 2 : who ? 7 : 4, 'always', false, .16);
    grn(); for (let i = 1; i < nx; i++) { const x = lerp(x0, x1, i / nx); g.box(x - .011, y0, z, x + .011, y1, z + .03, lod ? 16 : 19); } for (let j = 1; j < ny; j++) { const y = lerp(y0, y1, j / ny); g.box(x0, y - .011, z, x1, y + .011, z + .028, lod ? 16 : 28); }
    if (!lod) { g.box(x0, y0, z, x1, y0 + .025, z + .034, 20); for (const x of [x0, x1 - .022]) g.box(x, y0, z, x + .022, y1, z + .034, 19); g.box(x0, y1 - .022, z, x1, y1, z + .034, 24); }
  };
  wall(L, W, 6, [3, 4], -1); g.push().rotY(PI); wall(L, W, 6, [], -1); g.pop(); g.push().rotY(PI / 2); wall(W, L, 3, [], 1); g.pop(); g.push().rotY(-PI / 2); wall(W, L, 3, [], -1); g.pop();
  // the hatch: open front, tea urn and mugs in the light, flap propped up
  { const a = .045, c = L * 2 / 3 - .045, d = W, zb = d - 1.1, lit = (y: number): number => lerp(.035, .2, (y - 1.1) / .7);
    glow(g, WARM, (u, t) => lit(1.1 + t * .7) * (1 - .3 * Math.abs(u - .4)), a - .3, 1.05, c + .3, 1.9, zb, 4, 3, 'always', false, .45); g.push().rotY(PI / 2); glow(g, WARM, (_, t) => lit(1.1 + t * .7) * .6, -d + .05, 1.05, -zb, 1.85, a - .02, 1, 2, 'always', false, .45); g.pop(); g.push().rotY(-PI / 2); glow(g, WARM, (_, t) => lit(1.1 + t * .7) * .6, zb, 1.05, d - .05, 1.85, -c - .02, 1, 2, 'always', false, .45); g.pop(); g.push().move(0, 1.84, 0).rotX(PI / 2); glow(g, WARM, () => .12, a, zb, c, d - .05, 0); g.pop();
    g.mat('timber', { tint: [.6, .58, .6], dirt: .5 }); bv(g, lod, a - .04, 1.075, d - .5, c + .04, 1.115, d + .27, .008, true); g.mat('iron-black'); for (const x of [a + .2, c - .2]) limb(g, [[x, .8, d + .02, .012], [x, .92, d + .12, .01], [x, 1.07, d + .22, .012]], 5, lod ? 1 : 3);
    for (const y of [1.36, 1.6]) { g.mat('timber-dark'); g.box(a, y, zb + .01, c, y + .02, zb + .16); if (!lod) for (let x = a + .08; x < c - .05; x += r.r(.09, .15)) { const c2 = r.pick([[.55, .53, .48], [.4, .06, .05], [.08, .16, .3], [.5, .4, .12], [.2, .12, .07]] as RGB[]), q = r.r(.03, .045); g.layer('plain', { tint: c2, rough: .35 }); g.cyl(x, zb + .09, y + .02, y + .02 + r.r(.07, .15), q, q, 9); } }
    g.mat('steel', { metal: .7, rough: .3 }); g.push().move(c - .3, 1.115, d - .38); g.lathe([[.1, 0], [.11, .02], [.11, .3], [.09, .34], [.03, .36], [.02, .39], [0, .4]], lod ? 8 : 18); g.bar(0, .08, .1, 0, .08, .16, .012, 6); g.pop();
    if (!lod) { for (const [x, c2, h] of [[a + .2, [.45, .02, .015], .19], [a + .29, [.12, .05, .02], .2], [a + .38, [.6, .42, .04], .17]] as const) { g.layer('plain', { tint: c2, rough: .3 }); g.push().move(x, 1.115, d + .12); g.lathe([[.028, 0], [.03, .01], [.03, h * .6], [.012, h * .8], [.012, h], [0, h]], 10); g.pop(); } g.mat('white-plastic', { rough: .3 }); for (const [x, z] of [[a + .75, d + .1], [a + .88, d + .16], [c - .55, d + .06]]) { g.push().move(x, 1.115, z); g.lathe([[.03, 0], [.04, .09], [.036, .09], [.028, .02]], 12); g.pop(); } }
    g.emit([1, .74, .42], 5, 'always'); for (const x of [lerp(a, c, .3), lerp(a, c, .72)]) g.sphere(x, 1.74, d - .4, .045, lod ? 6 : 12); g.mat('iron-black'); for (const x of [lerp(a, c, .3), lerp(a, c, .72)]) g.cyl(x, d - .4, 1.77, 1.85, .05, .02, 8);
    g.push().move((a + c) / 2, 1.83, d + .03).rotX(1.32); grn(); bv(g, lod, -(c - a) / 2, 0, -.018, (c - a) / 2, .78, .012, .006, true); if (!lod) for (const k of [-1, 0, 1]) { g.push().rotY(PI); panel(g, k * .6 - .27, .06, k * .6 + .27, .72, .0185, .02, -.006); g.pop(); } g.pop();
    g.mat('iron-black'); for (const x of [a + .03, c - .03]) g.bar(x, 1.3, d + .03, x, 1.98, d + .64, .007, 5); sheet(g, 'menu-1', c + .14, 1.2, c + .5, 1.72, d + .022); sheet(g, 'notice', -L + .12, .4, -L + .46, .9, d + .004);
  }
  // roof: courses of felted shingles, boards along the verge, a turned drop at each end
  const N = lod ? 5 : 11, E = W + .24;
  for (const s of [0, 1]) {
    g.push().rotY(s * PI); const at = (t: number, up = 0): V2 => [lerp(E, 0, t) + up * Math.sin(slope), lerp(EV - .07, RG, t) + up * Math.cos(slope)];
    for (let k = 0; k < N; k++) { const [z0, y0] = at(k / N, .022), [z1, y1] = at((k + 1) / N, .004), [zb, yb] = at(k / N, .002), q = r.r(.85, 1.1); g.layer('slate', { tint: [.62 * q, .66 * q, .5 * q], rough: 1.1, dirt: .5 }); g.uo = k * .37; g.poly([[-L - .2, y0, z0], [L + .2, y0, z0], [L + .2, y1, z1], [-L - .2, y1, z1]]); g.poly([[-L - .2, yb, zb], [L + .2, yb, zb], [L + .2, y0, z0], [-L - .2, y0, z0]]); g.uo = 0; }
    grn(.8); g.poly([[L + .2, EV - .07, E], [-L - .2, EV - .07, E], [-L - .2, EV + .02, W - .02], [L + .2, EV + .02, W - .02]]); grn(); g.mat('iron-black'); const G = lod ? 0 : 1; if (G) { g.tube([[-L - .2, EV - .06, E + .035], [L + .2, EV - .06, E + .035]], .035, 6); g.tube([[-L + .1, EV - .08, E + .03], [-L + .1, EV - .16, W + .1], [-L + .1, EV - .3, W + .05], [-L + .1, .12, W + .05]], .028, 7); }
    g.push().rotY(PI / 2); // gable end
    grn(.95); g.poly([[-W, EV, L - .02], [W, EV, L - .02], [0, RG - .02, L - .02]]); if (!lod) for (let k = -4; k <= 4; k++) { g.mat('iron-black', { tint: [.004, .02, .012] }); const h = (RG - EV) * (1 - Math.abs(k * .22) / W); g.rect(k * .22 - .004, EV, k * .22 + .004, EV + h - .03, L - .0185); }
    grn(1.1); for (const q of [-1, 1]) { const m = lod ? 1 : 9, o: V2[] = [[q * (E + .02), EV - .09], [0, RG + .03], [0, RG - .12]]; for (let k = 1; k <= m * 2; k++) { const t = k / (m * 2); o.push([q * lerp(0, E + .02, t), lerp(RG - .12, EV - .23, t) - (k & 1 && !lod ? .035 : 0)]); } g.prism(o, L + .17, L + .21, true); }
    g.push().move(0, RG - .42, L + .19); grn(); if (!lod) g.lathe([[0, 0], [.02, .02], [.012, .06], [.035, .1], [.02, .14], [.03, .18], [.03, .42], [.045, .46], [.03, .5], [.035, .54], [.012, .62], [0, .74]], 10); else g.box(-.03, .1, -.03, .03, .7, .03, 51); g.pop(); g.mat('black-rubber', { tint: [.003, .006, .004] }); g.ao = .12; disc(g, 0, EV + .3, L - .018, .11, lod ? 6 : 16); g.ao = 1; grn(); if (!lod) { g.push().move(0, EV + .3, L - .018).rotX(PI / 2); g.lathe([[.14, 0], [.14, .02], [.11, .03], [.108, .0]], 18); g.pop(); }
    g.pop(); g.pop();
  }
  g.layer('lead', { tint: [.8, .8, .8] }); g.bar(-L - .2, RG + .015, 0, L + .2, RG + .015, 0, .035, lod ? 5 : 8);
  // ventilating lantern astride the ridge
  { const X = .68, Z = .32, y0 = RG - .22, y1 = RG + .2; grn(); for (const x of [-X, 0, X]) for (const z of [-Z, Z]) bv(g, lod, x - .035, y0, z - .035, x + .035, y1, z + .035, .005); bv(g, lod, -X - .02, y0 - .02, -Z - .02, X + .02, y0 + .1, Z + .02, .006); bv(g, lod, -X - .04, y1 - .06, -Z - .04, X + .04, y1, Z + .04, .006, true);
    g.mat('black-rubber', { tint: [.003, .008, .005] }); g.box(-X + .02, y0, -Z + .04, X - .02, y1, Z - .04, 51); grn(1.1); for (const s of [0, 1]) { g.push().rotY(s * PI); for (let k = 0; k < (lod ? 2 : 5); k++) { const y = y0 + .13 + k * (lod ? .11 : .048); g.poly([[-X, y, Z + .015], [X, y, Z + .015], [X, y + .035, Z - .03], [-X, y + .035, Z - .03]]); g.push().rotY(PI / 2); g.poly([[-Z, y, X + .015], [Z, y, X + .015], [Z, y + .035, X - .03], [-Z, y + .035, X - .03]]); g.pop(); } g.pop(); }
    g.layer('slate', { tint: [.55, .6, .45], rough: 1.1 }); block(g, [[-.02, y1], [.12, y1 - .01], [.12, y1 + .015], [-.1, y1 + .13], [-.3, y1 + .23]], X, Z); grn(); for (const x of [-X + .3, X - .3]) { g.push().move(x, y1 + .22, 0); g.lathe([[.035, 0], [.02, .03], [.03, .06], [.01, .1], [0, .24]], lod ? 5 : 9); g.pop(); } }
  // stove pipe
  g.mat('iron-black', { rough: .9, dirt: .6 }); g.push().move(-1.95, 0, -.45); g.lathe([[.075, 2.55], [.07, 3.42], [.085, 3.42], [.085, 3.46], [.065, 3.46], [.065, 3.52]], lod ? 6 : 12); g.lathe([[.13, 3.52], [.12, 3.55], [0, 3.6]], lod ? 6 : 12); g.pop();
  foot(g, i0, .35, .5);
}

/** Head facing +z, chin at 0, about .25 high. 0 bare with side hair, 1 bearded, 2 cocked hat, 3 youth. */
function head(g: Geo, lod: Lod, kind: number, seed: number): void {
  const n = [14, 8, 5][lod], sub = [3, 2, 1][lod]; body(g, [[-.05, 0, -.015, .05, .055], [0, 0, .008, .054, .064], [.05, 0, .018, .066, .082], [.11, 0, .012, .075, .094], [.17, 0, .002, .077, .097], [.215, 0, -.008, .062, .08], [.245, 0, -.012, 0, 0]], n, sub); if (lod === 2) return;
  limb(g, [[0, .135, .098, .009], [0, .1, .112, .013], [0, .085, .112, .014]], 6, 1); limb(g, [[-.046, .137, .081, .01], [0, .134, .096, .008], [.046, .137, .081, .01]], 5, lod ? 1 : 3); limb(g, [[-.02, .05, .09, .007], [0, .052, .097, .009], [.02, .05, .09, .007]], 5, 1); for (const s of [-1, 1]) limb(g, [[.078 * s, .1, -.005, .012], [.082 * s, .13, -.012, .017]], 5, 1);
  const nu = lod ? 8 : 18, nv = lod ? 3 : 8; // hair as a lumpy cap, low at the back
  skin(g, nu, nv, (i, j) => { const t = i / nu * TAU, f = Math.cos(t), low = lerp(.03, kind === 0 ? .2 : .165, sst(-.2, .75, f)), b = j / nv, y = lerp(low, .25, Math.sin(b * PI / 2)), k = Math.sqrt(Math.max(0, 1 - ((y - .14) / .118) ** 2)), q = (k * .092 + (b < 1 ? .004 : 0)) * (1 + .16 * noise(Math.sin(t) * 5, y * 26, f * 5, seed)); return [Math.sin(t) * q, y + .006, f * q * 1.2 - .008]; }, { wrap: true, crease: .2 });
  if (kind === 0) for (const s of [-1, 1]) limb(g, [[.07 * s, .12, .03, .018], [.068 * s, .07, .045, .02], [.056 * s, .03, .06, .012]], 6, lod ? 1 : 3);
  if (kind === 1) limb(g, [[0, .06, .07, .05], [0, .0, .085, .05], [0, -.07, .085, .035], [0, -.12, .08, .012]], 9, lod ? 1 : 3);
  if (kind === 2) { limb(g, [[-.235, .135, .0, .012], [-.18, .19, 0, .045], [-.08, .255, 0, .083], [0, .27, 0, .092], [.08, .255, 0, .083], [.18, .19, 0, .045], [.235, .135, 0, .012]], lod ? 6 : 10, lod ? 1 : 3); limb(g, [[.06, .2, .085, .014], [.07, .28, .08, .022], [.06, .34, .04, .008]], 5, 1); }
}
/** Standing figure 1.8 m tall in cast bronze. 0 frock coat, 1 robes, 2 officer in a cloak. */
function figure(g: Geo, lod: Lod, kind: number): void {
  const n = [26, 12, 5][lod], sub = [3, 2, 1][lod], a = [9, 6, 3][lod], fold = (amp: number, y1: number, q: number, s: number) => (t: number, y: number): number => amp * sst(y1, 0, y) * (Math.sin(t * q + noise(Math.sin(t) * 1.5, y * 2, Math.cos(t) * 1.5, s) * 2.6) + .5 * Math.sin(t * q * 1.7 + s)) + noise(Math.sin(t) * 3, y * 5, Math.cos(t) * 3, s) * .007;
  const L = (p: readonly V4[], m = a): void => limb(g, p, m, sub, lod < 2);
  if (kind === 1) {
    body(g, [[.0, 0, -.02, .34, .28], [.12, 0, -.02, .315, .255], [.5, .01, 0, .25, .2], [.92, .01, 0, .2, .155], [1.18, 0, .01, .21, .15], [1.36, 0, 0, .215, .13], [1.46, 0, -.01, .15, .095], [1.52, 0, -.005, .065, .065]], n, sub, (t, y) => { const a2 = Math.abs(t > PI ? t - TAU : t); return fold(.03, 1.25, 11, 3)(t, y) + .024 * sst(.16, .24, a2) * (1 - sst(.5, .62, a2)) * sst(1.47, 1.36, y); });
    if (lod === 2) { L([[-.15, 1.4, 0, .08], [-.29, 1.17, .06, .085], [-.06, 1.12, .26, .06]], 3); L([[.15, 1.4, 0, .08], [.35, 1.19, .12, .085], [.4, 1.36, .35, .035]], 3); g.push().move(0, 1.53, 0); head(g, 2, 1, 1); g.pop(); return; }
    L([[-.12, 1.41, 0, .065], [-.215, 1.35, 0, .078], [-.29, 1.2, .05, .08], [-.24, 1.08, .17, .095], [-.1, 1.1, .24, .08]]); L([[-.1, 1.1, .24, .03], [-.03, 1.13, .27, .028]]); L([[.12, 1.41, 0, .065], [.215, 1.35, 0, .078], [.33, 1.22, .06, .08], [.36, 1.17, .2, .09]]); L([[.36, 1.2, .24, .032], [.37, 1.32, .33, .03]]); // sleeves, hands
    g.push().move(-.04, 1.12, .3).rotX(-.5).rotY(.15); g.bevel(-.09, -.04, -.02, .09, .2, .025, .008, true); g.pop(); g.push().move(.38, 1.38, .35).rotZ(-.2); g.bar(0, -.1, 0, 0, .14, 0, .022, 8); g.pop();
    L([[.08, .03, .24, .045], [.09, .03, .36, .035]], 7); L([[-.1, .03, .22, .045], [-.12, .03, .33, .035]], 7); g.push().move(0, 1.53, .0); head(g, lod, 1, 11); g.pop(); return;
  }
  if (lod === 2) { body(g, [[0, 0, .02, .16, .14], [.5, 0, -.02, kind ? .3 : .24, .2], [1.0, 0, 0, .19, .14], [1.42, 0, 0, .2, .12], [1.52, 0, 0, .06, .06]], 5, 1); if (kind) { L([[-.18, 1.4, 0, .06], [-.37, 1.18, -.04, .055], [-.18, 1.02, .08, .035]], 3); L([[.18, 1.4, 0, .06], [.34, 1.19, .1, .054], [.37, 1.24, .5, .03]], 3); limb(g, [[-.235, 1.665, 0, .015], [0, 1.8, 0, .1], [.235, 1.665, 0, .015]], 4, 1, false); } else { L([[-.18, 1.4, 0, .06], [-.31, 1.13, -.02, .055], [-.07, 1.21, .18, .035]], 3); L([[.18, 1.4, 0, .06], [.29, 1.12, -.02, .054], [.3, .82, .08, .04]], 3); } g.push().move(0, 1.53, 0); head(g, 2, 0, 1); g.pop(); return; }
  // legs: weight on the figure's right, the other foot forward
  L([[-.1, .06, -.03, .05], [-.105, .28, -.05, .066], [-.1, .5, -.015, .06], [-.095, .72, -.01, .082], [-.08, .94, 0, .1]]); L([[.12, .06, .17, .05], [.12, .28, .12, .066], [.115, .5, .11, .06], [.095, .74, .035, .078], [.075, .94, -.005, .086]]);
  L([[-.1, .035, -.08, .04], [-.115, .035, .05, .043], [-.125, .025, .15, .03]], 8); L([[.12, .035, .12, .04], [.135, .035, .25, .043], [.15, .025, .35, .03]], 8);
  const open = (t: number): number => (Math.cos(t) > .9 ? -.03 : 0), skirt: V5[] = kind === 2 ? [[.8, 0, -.02, .186, .15], [.88, 0, -.012, .182, .14]] : [[.46, 0, -.045, .275, .215], [.7, 0, -.022, .225, .17]];
  body(g, [...skirt, [.98, 0, 0, .17, .125], [1.1, 0, .012, .178, .135], [1.26, 0, .02, .205, .148], [1.38, 0, .005, .212, .125], [1.45, 0, -.005, .15, .09], [1.5, 0, -.004, .07, .07]], n, sub, (t, y) => fold(kind === 2 ? .004 : .028, 1.0, 9, 5)(t, y) + (kind === 2 ? 0 : open(t) * sst(1.0, .7, y)));
  if (!lod) { for (const s of [-1, 1]) limb(g, [[.055 * s, 1.49, .045, .022], [.085 * s, 1.38, .13, .024], [.045 * s, 1.2, .165, .018], [.015 * s, 1.03, .145, .01]], 6, 4); for (let k = 0; k < 4; k++) g.sphere(.02, 1.0 + k * .065, .145 + k * .008, .009, 6); limb(g, [[-.05, 1.5, .05, .02], [0, 1.485, .075, .024], [.05, 1.5, .05, .02]], 6, 3); }
  if (kind === 0) { L([[-.13, 1.415, 0, .058], [-.218, 1.365, 0, .066], [-.31, 1.16, -.03, .056], [-.27, 1.06, .1, .046], [-.09, 1.2, .17, .034], [-.05, 1.23, .185, .032]]); L([[.13, 1.415, 0, .058], [.218, 1.365, 0, .066], [.29, 1.14, -.02, .054], [.3, .92, .06, .04], [.3, .84, .08, .036]]); g.push().move(.3, .82, .09).rotX(1.2).rotZ(.2); g.bar(0, -.17, 0, 0, .17, 0, .024, 8); g.pop(); }
  else {
    L([[-.13, 1.415, 0, .058], [-.218, 1.365, 0, .066], [-.37, 1.18, -.04, .055], [-.24, 1.03, .06, .042], [-.18, 1.02, .08, .035]]); L([[.13, 1.415, 0, .058], [.218, 1.365, 0, .066], [.33, 1.2, .08, .054], [.36, 1.16, .3, .04], [.37, 1.2, .4, .034]]); g.push().move(.37, 1.22, .44).rotX(1.1); g.cyl(0, 0, -.12, .16, .02, .026, 8); g.pop(); L([[.17, .95, -.02, .014], [.24, .6, -.18, .012], [.29, .25, -.34, .009]], 5); L([[.13, .98, .06, .02], [.19, 1.02, .04, .012]], 5);
    for (const s of [-1, 1]) { g.sphere(.2 * s, 1.43, 0, .06, 8, .5); }
    const cl = (i: number, j: number): V3 => { const t = lerp(1.7, TAU - 1.7, i / (lod ? 8 : 24)), h = j / (lod ? 4 : 10), y = lerp(.12, 1.46, h), q = lerp(.36, .19, h ** .8) + .03 * (1 - h) * Math.sin(i * 1.9 + h * 2); return [Math.sin(t) * q * 1.05, y, Math.cos(t) * q * .95 - .04]; }; for (const flip of [false, true]) skin(g, lod ? 8 : 24, lod ? 4 : 10, cl, { flip });
  }
  g.push().move(0, 1.53, 0); head(g, lod, kind, 21 + kind); g.pop();
}
/** Bronze on a pedestal, about 5 m in all. */
export function statue(g: Geo, lod: Lod, v: number): void {
  const i0 = g.nv, brz = (): Geo => g.mat('bronze', { tint: [.052, .05, .042], rough: .62, metal: .55, dirt: .6 }), die = (): Geo => (v === 0 ? g.mat('granite', { tint: [.42, .37, .36], rough: .8 }) : g.mat('stone', { tint: [.9, .88, .82], dirt: .8 })); let top = 2.35;
  g.mat('granite', { tint: v === 0 ? [.55, .52, .5] : [.8, .8, .78] });
  if (v === 2) { // drum pedestal
    top = 2.5; const n = [28, 12, 6][lod]; if (lod === 2) { block(g, [[0, 0], [0, .32]], .95, .95); die(); turn(g, [[.62, .32], [.6, top], [0, top]], n); } else { block(g, [[.25, 0], [.25, .15], [.235, .165], [0, .165], [0, .31], [-.015, .325]], .85, .85); die(); turn(g, [[.74, .325], [.74, .42], [.7, .46], [.72, .5], [.68, .56], [.62, .6], [.6, .66], [.585, 2.1], [.6, 2.14], [.64, 2.17], [.7, 2.26], [.73, 2.28], [.73, 2.4], [.7, 2.42], [.64, 2.5], [0, 2.5]], n); brz(); g.push().move(0, 1.35, .585); g.push().rotX(PI / 2); turn(g, [[.0, .0], [.21, .0], [.21, .02], [.18, .035], [.17, .02], [0, .03]], lod ? 10 : 24); g.pop(); g.pop(); }
  } else if (lod === 2) { block(g, [[.42, 0], [.42, .32]], .5, .5); die(); block(g, [[.03, .32], [0, top]], .5, .5); }
  else { block(g, [[.55, 0], [.55, .15], [.535, .165], [.3, .165], [.3, .31], [.285, .325]], .5, .5); die(); block(g, [[.16, .325], [.16, .46], [.13, .49], [.1, .5], [.06, .56], [.03, .6], [0, .63], [-.015, 1.95], [.0, 1.98], [.03, 1.99], [.06, 2.04], [.13, 2.09], [.15, 2.11], [.15, 2.2], [.13, 2.215], [.02, 2.27], [.02, 2.35]], .5, .5); if (v === 0) { brz(); for (const s of [0, 1, 3]) { g.push().rotY(s * PI / 2); bv(g, lod, -.36, .8, .48, .36, 1.75, .502, .01); if (!lod) { panel(g, -.35, .81, .35, 1.74, .5115, .02, .008); if (!s) { g.mat('bronze', { tint: [.19, .165, .12], rough: .5, metal: .55 }); inscription(g, ['OTTO FELL', 'TO THE LIFE OF TOIL', 'HE LIT THE HOTEL'], .56, 1.62, .5045); } } g.pop(); } } else if (!lod) { g.mat('black-rubber', { tint: [.06, .055, .05], dirt: .3 }); inscription(g, ['ELIOT HILL', 'HE FELT THE HEFT', 'OF THE LOT OF IT', 'TILL THE TOLL'], .76, 1.66, .4935); } }
  g.push().move(0, top, 0).scale(1.38); brz(); if (lod < 2) { if (v === 2) g.cyl(0, 0, 0, .04, .42, .4, lod ? 10 : 24); else bv(g, lod, -.36, 0, -.3, .36, .04, .4, .01); } g.move(0, lod < 2 ? .04 : 0, v === 0 ? -.03 : 0); figure(g, lod, v); g.pop();
  foot(g, i0, .4, .5);
}
/** Leaded capitals cut from straight strokes, so only words in E F H I L O T. */
const CAPS: Record<string, readonly V4[]> = { I: [[.22, 0, .36, 1]], L: [[0, 0, .14, 1], [.14, 0, .52, .12]], T: [[.22, 0, .36, .88], [0, .88, .58, 1]], E: [[0, 0, .14, 1], [.14, 0, .5, .12], [.14, .44, .42, .56], [.14, .88, .5, 1]], H: [[0, 0, .14, 1], [.46, 0, .6, 1], [.14, .44, .46, .56]], F: [[0, 0, .14, 1], [.14, .88, .5, 1], [.14, .44, .42, .56]], O: [[0, .08, .14, .92], [.46, .08, .6, .92], [.1, 0, .5, .12], [.1, .88, .5, 1]] };
function inscription(g: Geo, lines: readonly string[], w: number, y: number, z: number): void {
  lines.forEach((s, i) => { const h = Math.min(i ? .042 : .1, w / s.length / .8), p = h * .8; y -= h + (i === 1 ? .06 : .03); [...s].forEach((c, k) => { for (const [a, b, d, e] of CAPS[c] ?? []) g.rect((k + a - s.length / 2) * p, y + b * h, (k + d - s.length / 2) * p, y + e * h, z); }); });
}

/** Round Portland basin with a tazza and thin falls of water. */
export function fountain(g: Geo, lod: Lod): void {
  const i0 = g.nv, n = [48, 20, 9][lod], st = (): Geo => g.mat('stone', { tint: [.86, .84, .78], dirt: .8 }); st();
  if (lod === 2) { g.mat('granite'); turn(g, [[2.85, 0], [2.85, .12], [2.4, .12]], 10); st(); turn(g, [[2.4, .12], [2.44, .69], [2.05, .69], [2.05, .5]], 10); g.glass([.012, .018, .02], .08); turn(g, [[2.02, .5], [0, .5]], 6); st(); turn(g, [[.24, .5], [.24, 1.4], [1.03, 1.78], [.1, 1.78], [0, 2.4]], 5); return; }
  g.mat('granite'); g.lathe([[2.85, 0], [2.85, .1], [2.83, .12], [2.5, .12]], n); st(); g.lathe([[2.45, .12], [2.45, .2], [2.4, .24], [2.33, .28], [2.32, .48], [2.36, .52], [2.44, .56], [2.46, .6], [2.46, .66], [2.42, .69], [2.12, .69], [2.08, .66], [2.06, .3]], n);
  g.glass([.012, .02, .022], .07); skin(g, lod ? 20 : 48, lod ? 2 : 6, (i, j) => { const t = i / (lod ? 20 : 48) * TAU, q = lerp(2.07, .3, j / (lod ? 2 : 6)); return [Math.sin(t) * q, .52 + (lod ? 0 : .006 * Math.sin(q * 16) + .005 * noise(Math.sin(t) * q * 6, 0, Math.cos(t) * q * 6)), Math.cos(t) * q]; }, { wrap: true });
  st(); g.lathe([[.55, .3], [.55, .62], [.5, .66], [.4, .7], [.3, .8], [.22, .95], [.2, 1.1], [.26, 1.2], [.3, 1.24], [.27, 1.3], [.24, 1.36], [.4, 1.46], [.75, 1.58], [.98, 1.7], [1.03, 1.76], [1.03, 1.8], [.99, 1.82], [.9, 1.76]], lod ? 14 : 36); g.glass([.012, .02, .022], .07); g.lathe([[.95, 1.78], [.1, 1.78]], lod ? 14 : 36); st(); g.lathe([[.2, 1.7], [.14, 1.85], [.1, 2.0], [.16, 2.1], [.2, 2.16], [.12, 2.26], [.05, 2.36], [0, 2.4]], lod ? 8 : 18);
  g.layer('plain', { tint: [.5, .56, .6], rough: .12, dirt: 0 }); const m = lod ? 8 : 26; for (let k = 0; k < m; k++) { const t = k / m * TAU + Math.sin(k * 5) * .09, s = Math.sin(t), c = Math.cos(t), q = 1.03 + .04 * Math.sin(k * 3); g.tube([[s * q, 1.8, c * q], [s * (q + .06), 1.6, c * (q + .06)], [s * (q + .1), 1.1, c * (q + .1)], [s * (q + .12), .53, c * (q + .12)]], lod ? .012 : .005 + .003 * Math.sin(k * 7), 4); }
  foot(g, i0, .35, .55);
}

/** Wing: two rows of feathers fanned from a raised arm. Root at the shoulder blade, `s` the side. */
function wing(g: Geo, lod: Lod, s: number): void {
  const arm = spline([[.05, 1.42, .04], [.2, 1.72, -.12], [.36, 2.05, -.2], [.5, 2.32, -.3]], 8), N = [10, 7, 4][lod], m = lod ? 2 : 3;
  const at = (t: number): number[] => { const q = t * (arm.length - 1), i = Math.min(arm.length - 2, Math.floor(q)); return arm[i].map((v, k) => lerp(v, arm[i + 1][k], q - i)); };
  for (const row of lod === 2 ? [0] : [0, 1]) for (let k = 0; k < N; k++) {
    const t = k / (N - 1), p = at(row ? t * .92 : .08 + t * .92), a = lerp(-1.25, .98, t ** 1.15), len = (row ? .26 : .5) * lerp(.62, 1.0, Math.sin(t * 2.3)) * (row ? 1 : 1.12), w = (row ? .075 : .06) * (lod ? 1.7 : 1) * (lod === 2 ? 1.6 : 1), o = row ? .02 : 0;
    // the fan lies in a plane leaning out and back
    const d: V3 = [Math.cos(a) * .5, Math.sin(a), -Math.cos(a) * .78], q: V3 = [-Math.sin(a) * .5, Math.cos(a), Math.sin(a) * .78];
    for (const f of [false, true]) skin(g, 2, m, (i, j) => { const u = j / m, b = (i - 1) * w * Math.sin(Math.PI * (.22 + .74 * u)) ** .7 * (j === m ? .25 : 1), l = u * len, z = (i === 1 ? .012 : 0) + o + (f ? -.008 : 0), droop = -.06 * u * u; return [s * (p[0] + d[0] * l + q[0] * b + z * .84), p[1] + d[1] * l + q[1] * b + droop, p[2] + d[2] * l + q[2] * b + z * .54]; }, { flip: (s > 0) !== f });
  }
  limb(g, spline([[.04, 1.36, .06], [.2, 1.72, -.12], [.36, 2.05, -.2], [.5, 2.34, -.31]], lod ? 1 : 3).map((p, i, l): V4 => [s * p[0], p[1], p[2], lerp(.05, .018, i / (l.length - 1))]), lod ? 5 : 8, 1);
}
/** The archer on tiptoe, 1.8 m to the crown, leaning into the shot along +z. */
function archer(g: Geo, lod: Lod): void {
  const n = [10, 6, 3][lod], sub = [3, 1, 1][lod], L = (p: readonly V4[], m = n): void => limb(g, p, m, sub, lod < 2);
  L([[.03, .02, .1, .026], [.03, .045, .03, .036], [.03, .15, -.06, .036], [.035, .36, -.03, .058], [.045, .55, .045, .052], [.06, .78, .04, .08], [.07, .98, .01, .095]]);
  L([[-.07, 1.0, 0, .095], [-.1, .87, -.13, .082], [-.13, .73, -.3, .055], [-.13, .73, -.48, .056], [-.125, .75, -.7, .035], [-.12, .72, -.79, .036], [-.115, .62, -.91, .02]]);
  g.push().move(0, .97, 0).rotX(.36); body(g, [[-.07, 0, -.01, .11, .09], [.02, 0, -.012, .142, .108], [.12, 0, 0, .128, .095], [.23, 0, .006, .11, .082], [.36, 0, .014, .145, .102], [.46, 0, .012, .165, .105], [.55, 0, 0, .15, .085], [.61, 0, 0, .065, .058], [.69, 0, .012, .044, .046]], lod === 2 ? 4 : lod ? 8 : 16, sub); g.move(0, .72, .02).rotX(-.1).scale(.98); head(g, lod ? 2 : 1, 3, 5); g.pop();
  L([[.08, 1.47, .15, .06], [.17, 1.48, .2, .058], [.26, 1.5, .34, .046], [.33, 1.53, .5, .038], [.37, 1.58, .67, .031], [.4, 1.62, .79, .026]]); L([[-.08, 1.47, .15, .06], [-.17, 1.48, .18, .058], [-.33, 1.49, .1, .046], [-.47, 1.5, .04, .038], [-.38, 1.5, .22, .033], [-.24, 1.5, .37, .026]]);
  L([[.43, 2.3, .68, .008], [.43, 2.2, .58, .011], [.42, 1.98, .7, .016], [.41, 1.76, .84, .017], [.4, 1.62, .8, .019], [.41, 1.48, .84, .017], [.42, 1.26, .7, .016], [.43, 1.04, .58, .011], [.43, .94, .68, .008]].map((p): V4 => (lod ? [p[0], p[1], p[2], p[3] * (lod === 2 ? 1.8 : 1.2)] : p as never)), lod === 2 ? 3 : lod ? 4 : 5);
  for (const s of [-1, 1]) { g.push().move(.02 * s, 1.42, .06).rotX(s > 0 ? .3 : -.34).rotZ(-.16 * s).move(0, -1.42, -.06); wing(g, lod, s); g.pop(); } if (lod === 2) return; // one wing forward, one back, so both show from the side
  const P = spline([[.17, 1.06, -.04], [.15, 1.02, .1], [.02, .985, .185], [-.12, .985, .15], [-.185, 1.02, .02], [-.2, 1.07, -.16], [-.22, 1.1, -.36], [-.27, 1.04, -.56], [-.22, 1.12, -.76], [-.3, 1.08, -.94]], lod ? 1 : 3); // flying scarf
  for (const flip of [false, true]) skin(g, P.length - 1, 3, (i, j) => { const p = P[i], e = i / P.length, w = lerp(.075, .14, e), q = (j / 3 - .5) * 2, f = sst(.35, .8, e); return [p[0] + .035 * f * Math.sin(i * .8 + j), p[1] + q * w, p[2] + .03 * f * Math.sin(j * 2 + i * .5)]; }, { flip });
}
/** The Shaftesbury Memorial at Piccadilly Circus: steps 11 m across, about 11 m to the wing tips. */
export function eros(g: Geo, lod: Lod): void {
  const i0 = g.nv, n = [36, 20, 10][lod];
  const brz = (fl = .2): Geo => g.layer('metal-paint', { tint: [.05, .058, .047], rough: .85, metal: .38, dirt: .55 }).flood(fl);
  // cast bronze with verdigris in the hollows
  const lobed = (pts: readonly V4[], sub: number, m = n): void => { const P = spline(pts, lod ? 1 : sub); skin(g, m, P.length - 1, (i, j) => { const [r, y, a, b] = P[j], t = i / m * TAU, q = r * (1 + a * Math.cos(t * 4) + b * Math.cos(t * 8) + (lod ? 0 : .012 * noise(Math.sin(t) * 7, y * 7, Math.cos(t) * 7, 4))); return [Math.sin(t) * q, y, Math.cos(t) * q]; }, { wrap: true, paint: (p) => { const k = sst(.05, .6, noise(p[0] * 2.2, p[1] * 2.4, p[2] * 2.2, 9)); g.layer('metal-paint', { tint: [lerp(.045, .08, k), lerp(.052, .115, k), lerp(.042, .095, k)], rough: .85, metal: lerp(.39, .15, k), dirt: .55 }).flood(.2); }, ao: (p) => .6 + .4 * clamp(noise(p[0] * 3, p[1] * 3, p[2] * 3, 2) + .7) }); };
  g.mat('granite', { tint: [.72, .7, .68], dirt: .6 }); const S = 5.5 * Math.cos(PI / 8); faceted(g, lod === 2 ? [[S, 0], [S, .17], [S - 1.3, .51], [0, .51]] : [[S, 0], [S, .155], [S - .015, .17], [S - .65, .17], [S - .65, .325], [S - .665, .34], [S - 1.3, .34], [S - 1.3, .495], [S - 1.315, .51], [2, .51]], 8);
  brz(); if (lod === 2) faceted(g, [[2.7, .51], [2.75, 1.27], [2.5, 1.2], [0, 1.2]], 8); else {
    faceted(g, [[2.85, .51], [2.85, .6], [2.76, .66], [2.66, .7], [2.6, .98], [2.66, 1.06], [2.78, 1.12], [2.84, 1.2], [2.84, 1.27], [2.78, 1.3], [2.62, 1.3], [2.55, 1.22], [2.5, 1.0]], 8); g.glass([.01, .016, .016], .08); faceted(g, [[2.53, 1.16], [.5, 1.16]], 8);
    for (let k = 0; k < 8; k++) { g.push().rotY(k / 8 * TAU); brz(); if (!lod) { panel(g, -.95, .73, .95, .95, 2.63, .03, .012); for (const x of [-.6, 0, .6]) { g.push().move(x, .84, 2.63).rotX(PI / 2); g.lathe([[.085, 0], [.06, .035], [0, .045]], 6); g.pop(); } } g.push().rotY(PI / 8).move(0, 0, 2.6 / Math.cos(PI / 8)); limb(g, [[0, .55, .1, .13], [0, .8, .05, .1], [0, 1.05, .08, .09], [0, 1.24, .16, .11]], lod ? 4 : 6, lod ? 1 : 2, false); g.pop(); g.pop(); }
  }
  // lower pier, wide lobed tazza, second stage, small bowl, slim stem
  lobed([[1.55, 1.1, .04, .06], [1.4, 1.35, .05, .07], [1.02, 1.7, .08, .07], [.92, 2.0, .1, .05], [1.05, 2.35, .1, .08], [1.28, 2.65, .06, .09], [1.1, 2.88, .06, .06], [.82, 3.05, .06, .04], [.98, 3.2, .08, .04], [1.55, 3.38, .12, .04], [2.0, 3.58, .15, .035], [2.08, 3.7, .15, .035]], 2); lobed([[2.08, 3.7, .15, .035], [2.0, 3.76, .15, .035], [1.8, 3.68, .14, .03], [1.2, 3.55, .08, .02], [.7, 3.55, .06, .06]], 1);
  lobed([[.78, 3.5, .1, .1], [.62, 3.85, .12, .08], [.48, 4.25, .1, .05], [.52, 4.55, .08, .08], [.72, 4.82, .1, .12], [.6, 5.05, .1, .08], [.42, 5.3, .06, .04], [.4, 5.55, .05, .05], [.62, 5.72, .08, .05], [.94, 5.88, .12, .04], [.98, 5.97, .12, .04]], 2, lod ? n : 32); lobed([[.98, 5.97, .12, .04], [.9, 6.0, .12, .04], [.5, 5.92, .06, .03], [.3, 5.96, .05, .05]], 1, lod ? n : 32);
  lobed([[.34, 5.9, .06, .08], [.25, 6.2, .08, .05], [.23, 6.6, .06, .05], [.3, 6.85, .1, .06], [.2, 7.05, .06, .04], [.17, 7.35, .04, .04], [.27, 7.52, .06, .1], [.33, 7.66, .05, .1], [.24, 7.82, .04, .08], [.09, 7.92, 0, .02], [.05, 7.99, 0, 0], [0, 8.0, 0, 0]], 3, lod === 2 ? 5 : lod ? 10 : 14);
  if (lod < 2) for (let k = 0; k < 8; k++) { // fish at the foot, masks under the tazza, swags between them, scrolls on the upper stage
    g.push().rotY((k + .5) / 8 * TAU); brz(); if (k % 2) { limb(g, [[0, 1.2, 1.98, .05], [0, 1.27, 1.86, .1], [0, 1.36, 1.7, .19], [0, 1.52, 1.42, .2], [.08, 1.84, 1.12, .13], [.03, 2.12, 1.05, .075], [-.05, 2.32, 1.2, .045]], lod ? 4 : 7, lod ? 1 : 2); if (!lod) { for (const s of [-1, 1]) { limb(g, [[.14 * s, 1.45, 1.55, .05], [.27 * s, 1.38, 1.62, .035], [.36 * s, 1.28, 1.6, .01]], 5, 1); g.sphere(.13 * s, 1.44, 1.76, .035, 6); } limb(g, [[0, 1.68, 1.5, .05], [.03, 1.86, 1.42, .04], [.05, 2.0, 1.4, .01]], 5, 1); } } if (!lod && k % 2) limb(g, [[-.34, 2.52, 1.22, .012], [-.22, 2.42, 1.24, .055], [-.05, 2.3, 1.19, .045], [.12, 2.44, 1.24, .055], [.23, 2.55, 1.22, .012]], 5, 2);
    if (!lod) { const R = 1.32; g.push().move(0, 2.52, R - .06).scale(1.35); body(g, [[-.02, 0, .02, .05, .05], [.03, 0, .02, .1, .09], [.12, 0, .02, .13, .11], [.22, 0, .0, .12, .1], [.28, 0, -.02, 0, 0]], 8, 1); limb(g, [[0, .17, .12, .012], [0, .11, .145, .022]], 5, 1); limb(g, [[-.07, .19, .1, .018], [0, .17, .125, .016], [.07, .19, .1, .018]], 4, 1); limb(g, [[0, .05, .1, .05], [0, -.06, .1, .035], [0, -.14, .07, .01]], 6, 1); g.pop(); const a = PI / 4; limb(g, Array.from({ length: 8 }, (_, i): V4 => { const t = i / 7, w = t * a, y = 2.62 - .3 * Math.sin(t * PI), z = lerp(1.32, 1.14, Math.sin(t * PI)); return [Math.sin(w) * z, y, Math.cos(w) * z, .025 + .035 * Math.sin(t * PI) + (i % 2) * .012]; }), 5, 1); }
    if (k % 2 === 0) limb(g, [[0, 3.62, 1.05, .05], [0, 3.8, .98, .1], [0, 4.1, .74, .09], [0, 4.4, .6, .075], [0, 4.7, .74, .08], [0, 4.98, .84, .07], [0, 5.1, .72, .04]], lod ? 4 : 6, lod ? 1 : 2); g.pop();
  }
  const al = g.layer('plain', { tint: [.56, .57, .58], rough: .5, metal: .3, dirt: .45 }).flood(.34); void al; g.push().move(0, 8.0, 0).rotY(-1.05).scale(1.2); archer(g, lod); g.pop();
  foot(g, i0, .3, .6);
}

/** Way down to the trains. The ground is not cut, so the stair is drawn as lit nosings just above it, inside real walls. x is across, the street end faces +z. */
export function tubeEntrance(g: Geo, lod: Lod, v: number): void {
  const X = 1.35, Z = 2.3, i0 = g.nv, LIT: RGB = [1, .95, .82], iron = (): Geo => g.mat('iron-black', { tint: [.012, .018, .035], rough: .6 }), st = (): Geo => (v ? g.mat('granite', { tint: [.6, .6, .6] }) : g.mat('stone', { tint: [.92, .9, .84], dirt: .75 }));
  // the flight: treads getting brighter as they go down, dark risers between them
  const N = [15, 8, 4][lod], Y = lod === 2 ? .05 : .03; g.push().rotX(-PI / 2); for (let k = 0; k < N; k++) { const a = lerp(-Z + .1, Z - .25, k / N), b = lerp(-Z + .1, Z - .25, (k + 1) / N), p = lerp(.012, .15, (k / N) ** 1.1), nx = lod ? 1 : 5, worn = (u: number): number => p * (.75 + .25 * Math.sin(u * PI) + .16 * noise(u * 6, k * 1.7, 0, 3)); glow(g, LIT, worn, -X, a, X, a + (b - a) * .66, Y, nx); glow(g, [1, .72, .16], () => p * .55, -X, a + (b - a) * .66, X, a + (b - a) * .76, Y); glow(g, LIT, () => p * .13, -X, a + (b - a) * .76, X, b, Y); } g.pop();
  const H = v ? .22 : .98, T = v ? .09 : .16;
  for (const s of [-1, 1]) { st(); if (lod === 2) g.box(s * (X + T) - T, 0, -Z, s * (X + T) + T, H, Z, 55); else { g.push().move(s * (X + T), 0, 0); block(g, v ? [[0, 0], [0, H - .02], [-.02, H]] : [[.05, 0], [.05, .16], [.02, .2], [0, .22], [0, .84], [.03, .87], [.05, .9], [.05, .96], [.03, .98]], T, Z); g.pop(); } }
  st(); if (lod === 2) g.box(-X, 0, -Z, X, H, -Z + T * 2, 55); else { g.push().move(0, 0, -Z + T); block(g, v ? [[0, 0], [0, H - .02], [-.02, H]] : [[.05, 0], [.05, .16], [.02, .2], [0, .22], [0, .84], [.03, .87], [.05, .9], [.05, .96], [.03, .98]], X, T); g.pop(); }
  // tiled inner faces catching the light from below
  const inner = (w: number, z: number): void => { glow(g, LIT, (u, t) => lerp(.2, .035, t ** .8) * (lod ? 1 : .85 + .3 * noise(u * 5, t * 2, z, 5)), -w, .02, w, H - .02, z, lod ? 1 : 6, lod ? 1 : 3); if (!lod && !v) { g.mat('grey-plastic', { tint: [.07, .075, .07] }); for (let y = .17; y < H - .05; y += .15) g.rect(-w, y - .0025, w, y + .0025, z + .002); for (let x = -w + .15; x < w; x += .15) g.rect(x - .0025, .02, x + .0025, H - .02, z + .002); } };
  g.push().rotY(PI / 2); inner(Z, -X + .012); g.pop(); g.push().rotY(-PI / 2); inner(Z, -X + .012); g.pop(); inner(X, -Z + T * 2 + .012);
  if (v) { // iron railing on the granite kerb
    iron(); const run = (x0: number, z0: number, x1: number, z1: number): void => { const l = Math.hypot(x1 - x0, z1 - z0), m = Math.round(l / (lod ? .3 : .125)); g.bar(x0, 1.12, z0, x1, 1.12, z1, .024, [8, 4, 3][lod]); if (lod === 2) return; g.bar(x0, .32, z0, x1, .32, z1, .014, 5); g.bar(x0, .98, z0, x1, .98, z1, .012, 5); for (let k = 0; k <= m; k++) { const t = k / m, x = lerp(x0, x1, t), z = lerp(z0, z1, t); if (k % 8 === 0 && !lod) { g.bevel(x - .03, .2, z - .03, x + .03, 1.16, z + .03, .006); g.sphere(x, 1.2, z, .042, 8); } else g.bar(x, .2, z, x, 1.12, z, .0085, 4); } }; for (const s of [-1, 1]) run(s * (X + T), -Z + T, s * (X + T), Z - .1); run(-X, -Z + T, X, -Z + T);
  } else if (lod < 2) { iron(); for (const s of [-1, 1]) { const x = s * (X + T); g.bar(x, 1.14, -Z + .1, x, 1.14, Z - .2, .024, lod ? 4 : 8); for (let k = 0; k < 6; k++) { const z = lerp(-Z + .15, Z - .3, k / 5); g.lathe([[.03, .98], [.02, 1.02], [.014, 1.12]], 6, x, z); } } }
  // hand rails running down out of sight
  if (lod < 2) { g.mat('steel', { metal: .7 }); for (const x of [-X + .09, 0, X - .09]) { g.tube([[x, .0, Z - .16], [x, .9, Z - .14], [x, .98, Z - .26], [x, .92, Z - .45], [x, -.1, Z - 2.1]], .021, lod ? 5 : 9); } }
  // posts, lamps and the sign: lit band on a blue-black frame
  const py = v ? 3.05 : 2.95, sx = X + T; iron();
  for (const s of [-1, 1]) {
    g.push().move(s * sx, 0, Z - .06); if (lod === 2) { iron(); g.box(-.06, 0, -.06, .06, py + .1, .06, 51); g.emit([1, .9, .7], 14, 'night'); g.box(-.14, py + .1, -.14, .14, py + .4, .14, 55); g.pop(); continue; } else { if (!v) { st(); block(g, [[.06, 0], [.06, .2], [.02, .24], [.02, .98], [.06, 1.03], [.06, 1.1], [.0, 1.16]], .2, .2); } iron(); g.lathe(v ? [[.11, 0], [.11, .3], [.08, .36], [.06, .45], [.055, 1.2], [.075, 1.25], [.055, 1.3], [.045, py - .35], [.07, py - .3], [.05, py - .22], [.05, py]] : [[.12, 1.14], [.09, 1.22], [.06, 1.3], [.05, 1.5], [.045, py - .3], [.065, py - .25], [.05, py - .2], [.05, py]], lod ? 7 : 14); g.lathe([[.05, py], [.1, py + .04], [.11, py + .07], [.06, py + .1]], lod ? 7 : 14); }
    g.emit([1, .9, .7], 14, 'night'); g.sphere(0, py + .25, 0, .165, [18, 9, 5][lod]); iron(); if (lod < 2) g.lathe([[.06, py + .4], [.05, py + .43], [.015, py + .47], [.02, py + .5], [0, py + .56]], 8); g.pop();
  }
  g.push().move(0, 0, Z - .06); const y0 = 2.38, y1 = 2.78, W = sx - .06; g.layer('metal-paint', { tint: [.008, .016, .06], rough: .5, dirt: .3 }); bv(g, lod, -W, y0, -.05, W, y1, .05, .012, true); for (const s of [0, 1]) { if (lod === 2 && s) break; g.push().rotY(s * PI); sheet(g, 'tube-sign', -W + .08, y0 + .04, W - .08, y1 - .04, lod === 2 ? .062 : .0525, .5, 'always'); g.pop(); }
  if (lod < 2) { iron(); g.bar(-W, y0 - .04, 0, W, y0 - .04, 0, .016, 6); g.bar(-W, y1 + .04, 0, W, y1 + .04, 0, .016, 6); const m = lod ? 6 : 18; g.tube(Array.from({ length: m + 1 }, (_, i): V3 => { const t = i / m; return [lerp(-W, W, t), y1 + .06 + Math.sin(t * PI) * .42, 0]; }), .022, lod ? 4 : 7); if (!lod) { for (const s of [-1, 1]) { // wrought scrolls: a long stem off the bar curling into a volute
          const curl = (x0: number, y: number, cx: number, cy: number, R: number, d: number, up: number): void => g.tube([[x0, y, 0], ...Array.from({ length: 20 }, (_, i): V3 => { const a = -PI / 2 + i / 19 * 7.6, q = R * (1 - i / 19 * .82); return [cx + d * Math.cos(a) * q, cy + up * Math.sin(a) * q, 0]; })], .0095, 5); curl(s * .02, y1 + .05, s * .3, y1 + .2, .145, s, 1); curl(s * .95, y1 + .05, s * .68, y1 + .155, .1, -s, 1); curl(s * 1.4, y1 + .05, s * 1.12, y1 + .12, .065, -s, 1); curl(s * (W - .01), y0 - .5, s * (W - .16), y0 - .19, .14, -s, -1); } g.lathe([[.02, y1 + .46], [.04, y1 + .5], [.02, y1 + .55], [0, y1 + .68]], 8); } }
  g.pop(); foot(g, i0, .22, .6);
}
export type { V5 };
