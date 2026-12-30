/** Benches, planters, rubbish and bicycles. */
import type { Geo } from '../kit/geo';
import type { MatDef, RGB } from '../kit/mats';
import { Rng } from '../kit/rng';
import { block, blooms, bush, bv, clamp, foot, leaves, lerp, limb, noise, PI, shell, skin, spline, sst, TAU, type Lod, type V2, type V3, type V4 } from './furniture-b-kit';

/** 0 timber slats on cast-iron ends, 1 stone block, 2 steel. */
export function bench(g: Geo, lod: Lod, v: number): void {
  const i0 = g.nv, L = .92, s = [10, 5, 3][lod];
  if (v === 0) {
    const wood = (k: number): Geo => g.mat('timber', { tint: [.5 + k * .07, .52 + k * .07, .6 + k * .08], rough: .9, dirt: .6 });
    const seat: V3[] = [[.24, .435, -.05], [.155, .45, 0], [.07, .452, .02], [-.015, .448, .04], [-.1, .442, .06]], back: V3[] = [[-.165, .52, 1.3], [-.19, .605, 1.3], [-.215, .69, 1.3], [-.24, .775, 1.3], [-.263, .855, 1.3]];
    [...seat, ...back].forEach(([z, y, t], i) => { if (lod === 2 && i !== 2 && i !== 6 && i !== 8) return; const w = lod === 2 ? (i === 2 ? .19 : .075) : .034; g.push().move(0, y, z).rotX(-t); wood((i * 7) % 3 - 1); bv(g, lod, -L, -.013, -w, L, .013, w, .006, true); g.pop(); });
    for (const x of lod === 2 ? [-.8, .8] : [-.82, 0, .82]) {
      g.mat('iron-black', { rough: .7 }); g.push().move(x, 0, 0);
      const bar = (p: readonly V4[], n = lod ? 4 : 7): void => limb(g, p, n, lod ? 1 : 4, !lod);
      if (lod === 2) { g.box(-.02, 0, .2, .02, .43, .24, 19); g.box(-.02, 0, -.26, .02, .85, -.2, 51); g.pop(); continue; }
      bar([[0, .02, .27, .02], [0, .16, .235, .015], [0, .3, .255, .015], [0, .42, .22, .02], [0, .425, .05, .017], [0, .41, -.12, .018], [0, .55, -.19, .017], [0, .87, -.285, .014]]);
      bar([[0, .02, -.31, .02], [0, .18, -.235, .015], [0, .32, -.19, .015], [0, .42, -.12, .018]]);
      if (x) { bar([[0, .43, .225, .014], [0, .55, .245, .013], [0, .66, .2, .016], [0, .67, 0, .015], [0, .655, -.21, .014]]); if (!lod) bar([[0, .655, .225, .013], [0, .63, .27, .012], [0, .585, .265, .011], [0, .59, .225, .01], [0, .615, .23, .009]], 6); }
      if (!lod) { bar([[0, .2, .235, .01], [0, .3, .12, .01], [0, .28, -.03, .01], [0, .2, -.225, .01]], 5); for (const z of [.27, -.31]) g.bevel(-.03, 0, z - .045, .03, .02, z + .045, .005); } g.pop();
    }
  } else if (v === 1) {
    g.mat('granite', { tint: [.85, .84, .82], dirt: .55 }); if (lod === 2) { g.box(-.95, 0, -.27, .95, .46, .27, 55); return; }
    g.ao = .4; g.box(-.86, 0, -.2, .86, .07, .2, 51); g.ao = 1; bv(g, lod, -.95, .07, -.27, .95, .455, .27, .018, true);
    if (!lod) { g.mat('steel', { metal: .7 }); for (const x of [-.6, -.2, .2, .6]) g.bevel(x - .02, .44, .245, x + .02, .468, .278, .006); }
    g.mat('timber', { tint: [.62, .64, .72], dirt: .6 }); for (let k = 0; k < 5; k++) bv(g, lod, -.93, .458, -.2 + k * .085, -.05, .482, -.2 + k * .085 + .072, .005, true);
  } else {
    const st = (): Geo => g.mat('iron-grey', { tint: [.06, .065, .07], rough: .7, metal: .3 }), prof = spline([[.27, .4], [.24, .44], [.12, .435], [-.05, .42], [-.16, .47], [-.23, .66], [-.3, .84]], lod ? 2 : 3);
    st(); if (lod === 2) { g.box(-L, .4, -.12, L, .44, .26); g.push().move(0, .44, -.16).rotX(-.35); g.box(-L, 0, -.02, L, .42, .02); g.pop(); for (const x of [-.7, .7]) g.box(x - .03, 0, -.2, x + .03, .4, .2, 51); return; }
    prof.forEach(([z, y], i) => { if (i % (lod ? 1 : 1) === 0) g.bar(-L, y, z, L, y, z, .0125, lod ? 4 : 7); });
    for (const x of [-L, L]) { g.push().move(x, 0, 0); st(); limb(g, prof.map(([z, y]): V4 => [0, y, z, .017]), lod ? 4 : 7, 1); g.pop(); }
    for (const x of [-.78, .78]) { g.push().move(x, 0, 0); st(); limb(g, prof.map(([z, y]): V4 => [0, y - .012, z - .008, .018]), lod ? 4 : 8, 1); limb(g, [[0, .0, .2, .022], [0, .22, .18, .02], [0, .43, .16, .02]], lod ? 4 : 8, 1); limb(g, [[0, .0, -.24, .022], [0, .22, -.17, .02], [0, .42, -.1, .02]], lod ? 4 : 8, 1); limb(g, [[0, .43, .22, .016], [0, .62, .23, .016], [0, .65, .16, .016], [0, .64, -.22, .016]], lod ? 4 : 8, lod ? 1 : 3); g.cyl(0, .2, 0, .012, .05, .05, s); g.cyl(0, -.24, 0, .012, .05, .05, s); g.pop(); }
  }
  foot(g, i0, .3, .5);
}

const BOX: readonly RGB[] = [[.62, .85, .62], [.45, .66, .5], [.8, 1, .62]], BAY: readonly RGB[] = [[.5, .74, .62], [.38, .56, .5], [.7, .92, .7]], OLIVE: readonly RGB[] = [[1.05, 1.15, 1.9], [.7, .8, 1.2], [1.25, 1.35, 2.3]];
/** Laurel, holly, privet and rhododendron as they grow behind the railings of a London square, down to the ground and higher than a man. Lies along x. */
export function shrub(g: Geo, lod: Lod, v: number): void {
  const r = new Rng(900 + v), h = [2.2, 2.9, 1.9, 3.3, 2.5][v]!, k = [1, .86, 1.12, .8, .94][v]!, tints: RGB[] = ([[1.0, 1.22, .74], [.6, .82, .52], [.84, 1.06, .62], [.46, .66, .46]] as const).map(([a, b, c]) => [a * k, b * k, c * k * (v % 2 ? 1.15 : 1)]);
  for (let q = 0; q < 3; q++) { const x = (q - 1) * .72 + r.r(-.12, .12), y = h * (q === v % 3 ? .5 : r.r(.36, .45)), w = r.r(.62, .86); bush(g, lod, r, [x, y * .94, r.r(-.18, .18)], [w, y * 1.04, r.r(.66, .86)], { p: 3.6, leaf: .085, n: 520, tints, loose: .2, wide: .6, lift: .7 }); }
}
/** 0 bay ball in a square planter, 1 trough with a low hedge, 2 terracotta pot, 3 olive tree. */
export function planter(g: Geo, lod: Lod, v: number): void {
  const i0 = g.nv, r = new Rng(500 + v), n = [28, 12, 7][lod], soil = (hx: number, hz: number, y: number): void => { if (lod === 2) return; g.mat('soil'); g.ao = .5; g.flat(-hx, -hz, hx, hz, y); g.ao = 1; };
  if (v === 0) {
    g.layer('metal-paint', { tint: [.03, .032, .036], rough: .9, dirt: .5 }); block(g, lod ? [[-.03, 0], [0, .56]] : [[-.045, 0], [-.045, .02], [-.03, .025], [-.004, .54], [.004, .545], [.004, .575], [0, .58]], .25, .25, lod === 2); if (lod < 2) block(g, [[0, .56 + (lod ? 0 : .02)], [-.025, .56 + (lod ? 0 : .02)], [-.025, .5]], .25, .25, false); soil(.23, .23, .515);
    g.mat('bark', { tint: [.6, .5, .4] }); limb(g, [[0, .48, 0, .022], [.008, .7, .005, .018], [-.004, 1.05, 0, .017]], [8, 5, 3][lod], lod ? 1 : 3, false); bush(g, lod, r, [0, 1.28, 0], [.31, .31, .31], { leaf: .058, n: 1250, tints: BAY, loose: .06, lift: .5 });
  } else if (v === 1) {
    g.layer('metal-panel', { tint: [.075, .078, .08], rough: .8, metal: .2, dirt: .5 }); bv(g, lod, -.75, .03, -.2, .75, .5, .2, .012); if (lod < 2) { g.box(-.72, 0, -.17, .72, .03, .17, 51); soil(.73, .18, .503); }
    if (lod === 2) { bush(g, 2, r, [0, .68, 0], [.74, .22, .21], { p: 6, leaf: .04, n: 0, tints: BOX }); return; }
    bush(g, lod, r, [0, .67, 0], [.72, .2, .19], { p: 7, leaf: .042, n: 2000, tints: BOX, loose: .06, wide: .5 });
    if (!lod) { const at = (): readonly [V3, V3] => { const x = r.r(-.72, .72), t = r.f(); return [[x, .53 - t * .2 * (.5 + .5 * Math.sin(x * 9)), .2 + .02 * Math.sin(t * 3)], [0, -.3, 1]]; }; ivy(g, r, 260, at); }
  } else if (v === 2) {
    g.layer('terracotta', { tint: [1.0, .74, .58], rough: 1, dirt: .55 }); g.lathe(lod === 2 ? [[.17, 0], [.27, .46]] : [[0, 0], [.17, 0], [.175, .01], [.25, .36], [.275, .37], [.283, .385], [.285, .44], [.278, .452], [.255, .452], [.245, .4]], n); if (lod < 2) { g.mat('soil'); g.ao = .5; g.lathe([[.248, .405], [0, .42]], n); g.ao = 1; }
    bush(g, lod, r, [0, .66, 0], [.33, .29, .33], { leaf: .07, n: 1000, tints: BOX, loose: .18, wide: .62, lift: .6 }); if (lod < 2) blooms(g, r, lod ? 16 : 58, lod ? .055 : .032, shell(r, [0, .7, 0], [.33, .29, .33], 2, 1.05, 1.2), [[.5, .015, .02], [.36, .01, .02]]);
  } else {
    g.mat('concrete', { tint: [.75, .73, .7] }); if (lod === 2) g.box(-.29, 0, -.29, .29, .58, .29, 55); else { bv(g, lod, -.29, .02, -.29, .29, .56, .29, .015); block(g, [[-.0, .55], [.012, .56], [.012, .6], [-.03, .6], [-.035, .55]], .29, .29, false); soil(.26, .26, .562); }
    g.mat('bark', { tint: [.95, .92, .82] }); const m = [8, 5, 3][lod], sub = lod ? 1 : 3;
    limb(g, [[0, .5, 0, .055], [.03, .75, .01, .042], [-.01, 1.0, .02, .04], [.02, 1.2, 0, .035]], m, sub, false); limb(g, [[.02, 1.15, 0, .032], [.14, 1.38, .06, .022], [.2, 1.6, .05, .012]], m, sub, false); limb(g, [[.02, 1.15, 0, .03], [-.12, 1.4, -.03, .02], [-.2, 1.65, .02, .011]], m, sub, false); if (lod < 2) limb(g, [[.02, 1.18, 0, .025], [.02, 1.45, -.08, .017], [.05, 1.75, -.06, .01]], m, sub, false);
    const puff: readonly (readonly [V3, number])[] = [[[.2, 1.62, .06], .24], [[-.2, 1.66, .02], .25], [[.03, 1.86, -.04], .24], [[.02, 1.6, .16], .2], [[.0, 1.62, -.2], .19]];
    if (lod === 2) bush(g, 2, r, [0, 1.7, 0], [.42, .35, .36], { leaf: .05, n: 0, tints: OLIVE }); else for (const [c, q] of puff) { if (!lod) bush(g, 1, r, c, [q * .52, q * .45, q * .52], { leaf: 0, n: 0, tints: [[.45, .5, .6]] }); leaves(g, r, lod ? 80 : 420, lod ? .11 : .068, shell(r, c, [q, q * .85, q], 2, .35, 1.1), OLIVE, lod ? .26 : .17, 1.1); }
  }
  foot(g, i0, .3, .5);
}
function ivy(g: Geo, r: Rng, n: number, at: () => readonly [V3, V3]): void { for (let i = 0; i < n; i++) { const [p, d] = at(), s = r.r(.02, .035), a = r.r(0, TAU), c = r.r(.7, 1.3); g.layer('grass', { tint: [.5 * c, .7 * c, .5 * c], rough: .7, dirt: 0 }); const q = (t: number, k: number): number => g.v(p[0] + Math.cos(a + t) * s * k, p[1] + Math.sin(a + t) * s * k, p[2] + r.r(0, .012), d[0] + Math.cos(a + t) * .4, d[1] + .4 + Math.sin(a + t) * .4, d[2], p[0], p[1]); const o = [q(0, 1.2), q(1.5, .8), q(PI, .5), q(-1.5, .8)]; g.tri(o[0], o[1], o[2]); g.tri(o[0], o[2], o[3]); } }

type Bag = readonly [x: number, z: number, y: number, r: number, h: number, kind: 0 | 1 | 2, tilt: number];
const HEAPS: readonly (readonly Bag[])[] = [
  [[-.24, .02, 0, .3, .6, 0, .1], [.29, -.04, 0, .27, .5, 0, -.18]],
  [[-.5, -.05, 0, .31, .62, 0, .12], [.08, -.1, 0, .33, .66, 0, -.05], [.62, .02, 0, .27, .46, 0, -.35], [.18, .36, 0, .24, .4, 1, .3]],
  [[-.62, -.12, 0, .32, .6, 0, .15], [-.05, -.16, 0, .34, .68, 0, .02], [.56, -.1, 0, .32, .6, 0, -.12], [-.32, .3, 0, .27, .44, 0, .3], [.32, .32, 0, .29, .46, 2, -.2], [.2, -.05, .42, .27, .42, 0, .3]],
  [[-.35, -.05, 0, .3, .58, 1, .1], [.25, -.1, 0, .32, .62, 1, -.1], [-.02, .32, 0, .26, .42, 0, .2]],
  [[-1.05, -.1, 0, .31, .58, 0, .2], [-.48, -.18, 0, .34, .68, 0, .05], [.12, -.16, 0, .33, .64, 0, -.06], [.72, -.12, 0, .32, .6, 1, -.1], [1.2, .02, 0, .26, .44, 0, -.35], [-.74, .3, 0, .28, .44, 0, .3], [-.1, .34, 0, .3, .48, 0, -.1], [.5, .34, 0, .26, .42, 2, -.3], [-.2, -.06, .44, .28, .44, 0, .35]],
];
const SACK: readonly V2[] = [[0, 0], [.6, 0], [.9, .08], [1, .3], [.95, .52], [.74, .74], [.42, .88], [.15, .955], [.085, 1], [.15, 1.05], [.25, 1.12], [.03, 1.03]];
/** A tied sack: lumps from what is inside, sharp folds in the film, pleats running up to the knot. */
function sack(g: Geo, lod: Lod, seed: number, R: number, H: number, kind: 0 | 1 | 2, few: boolean): void {
  const nu = [few ? 32 : 22, few ? 13 : 10, 5][lod], P = lod ? [SACK[1], SACK[2], SACK[4], ...(lod === 2 ? [[0, 1.02]] : [SACK[5], SACK[6], SACK[8], SACK[10], SACK[11]])].map((q) => [...q]) : [...spline(SACK.slice(1, few ? 7 : 8), few ? 3 : 2), ...SACK.slice(few ? 7 : 8).map((q) => [...q])], ridge = (n: number): number => 1 - 2.4 * Math.abs(n), r = new Rng(seed);
  const junk: readonly RGB[] = kind === 1 ? [[.32, .34, .35], [.3, .22, .14], [.45, .46, .46], [.12, .2, .3], [.2, .28, .2], [.4, .38, .35]] : [[.02, .06, .22], [.03, .09, .3], [.02, .05, .16]];
  if (!kind) g.mat('bin-bag');
  skin(g, nu, P.length - 1, (i, j) => {
    const [k, y] = P[j], t = i / nu * TAU, s = Math.sin(t), c = Math.cos(t), up = sst(.5, .95, y), neck = sst(.95, 1.02, y);
    const lump = noise(s * 1.2, y * 1.6, c * 1.2, seed) * .2 + ridge(noise(s * 2.3 + 9, y * 2.4, c * 2.3, seed)) * .07 * (1 - neck) + (lod === 2 ? 0 : ridge(noise(s * 5 + 3, y * 4.2, c * 5, seed + 5)) * .045 * (1 - neck));
    const pleat = up * (.1 + .25 * neck) * (Math.abs(((t * 5.5 / PI + noise(s * 2, c * 2, 1, seed) * .8) % 1 + 1) % 1 - .5) * 2 - .5), q = R * k * (1 + lump * (1 - neck * .7) + pleat), sag = noise(s * 1.5, 4, c * 1.5, seed) * .06 * (1 - up);
    return [s * q + H * .06 * up * Math.sin(seed), Math.max(0, H * (y + sag * (y > .02 ? 1 : 0) + neck * .05 * Math.sin(t * 2 + seed))), c * q + H * .06 * up * Math.cos(seed)];
  }, { wrap: true, crease: lod === 2 ? 0 : .5, ao: (p) => .35 + .65 * sst(0, H * .55, p[1]), paint: kind ? (p) => { const c = junk[Math.min(junk.length - 1, Math.floor(clamp(noise(p[0] * 9, p[1] * 9, p[2] * 9, seed) * .75 + .5) * junk.length))], f = kind === 1 ? .55 : .8; g.layer('plain', { tint: [c[0] * f, c[1] * f, c[2] * f], rough: .2, dirt: .1 }); } : undefined }); void r;
}
/** Flattened box: brown sheet with fold lines and loose flaps. */
function carton(g: Geo, lod: Lod, r: Rng, w: number, h: number): void {
  const c = r.r(.85, 1.1), card = (k = 1): Geo => g.layer('plain', { tint: [.28 * c * k, .205 * c * k, .135 * c * k], rough: .92, dirt: .45 }), t = .008; card(); g.box(-w, 0, -t, 0, h, t); g.push().rotY(.16); g.box(0, 0, -t, w, h * .98, t); g.pop();
  if (lod) return; card(.9); g.push().move(0, h, 0).rotX(.35); g.box(-w * .97, 0, -.004, -.01, h * .26, .004); g.pop(); g.push().move(0, h * .98, 0).rotY(.16).rotX(-.25); g.box(.01, 0, -.004, w * .97, h * .24, .004); g.pop(); g.layer('plain', { tint: [.42, .33, .2], rough: .35, dirt: .2 }); g.rect(-w * .55, 0, -w * .45, h, t + .001);
}
/** Soho at night: the bags are out. */
export function binbags(g: Geo, lod: Lod, v: number): void {
  const H = HEAPS[v], i0 = g.nv, r = new Rng(40 + v);
  H.forEach(([x, z, y, R, h, kind, tilt], i) => { if (lod === 2 && H.length > 4 && (i & 1)) return; g.push().move(x, y, z).rotY(i * 1.9 + v).rotZ(tilt * .5).scale(lod === 2 && H.length > 4 ? 1.22 : 1); sack(g, lod, 100 * v + i * 7 + 3, R, h, kind, H.length < 3); g.pop(); });
  const cards: readonly (readonly [number, number, number, number, number, number])[] = [[], [[-.1, -.42, .1, .3, .75, -.22]], [[.55, -.46, .2, .32, .85, -.2], [-.85, .1, 1.3, .24, .6, -.3]], [[.62, .1, -1.1, .26, .7, -.3]], [[-.9, -.46, .1, .34, .9, -.18], [.35, -.48, -.05, .3, .8, -.16], [1.3, .3, -.6, .2, .5, -.5]]][v] as never;
  for (const [x, z, a, w, h, lean] of cards) { g.push().move(x, 0, z).rotY(a).rotX(-lean * (z < -.3 ? 1 : 1)); carton(g, lod === 2 ? 1 : lod, r, w, h); g.pop(); if (lod === 2) break; }
  if (!lod && v !== 0) { g.push().move(v === 3 ? -.75 : .1, .006, .55 + (v === 4 ? .12 : 0)).rotY(.4); g.layer('plain', { tint: [.25, .185, .125], rough: .95, dirt: .8 }); g.box(-.3, 0, -.2, .3, .012, .2, 55); g.pop(); g.push().move(-.45, .04, .66).rotZ(PI / 2); g.layer('plain', { tint: [.55, .54, .5], rough: .5 }); g.lathe([[0, 0], [.03, 0], [.042, .11], [.044, .11]], 12); g.pop(); }
  foot(g, i0, .12, .6);
}

/** Flat wheel for the far level, seen from both sides. */
const hoop = (g: Geo, z: number, y: number, r: number, w: number): void => { for (let k = 0; k < 6; k++) { const P = (q: number, R: number): V3 => [0, y + Math.sin(q / 6 * TAU) * R, z + Math.cos(q / 6 * TAU) * R], q: V3[] = [P(k, r), P(k + 1, r), P(k + 1, r - w), P(k, r - w)]; g.poly(q); g.poly(q.reverse()); } };
const ring = (r: number, n: number): V3[] => Array.from({ length: n }, (_, i): V3 => [0, Math.sin(i / n * TAU) * r, Math.cos(i / n * TAU) * r]);
/** Bicycle standing on its wheels, front towards +z. `drop` bars, or a town bike with guards. */
function bicycle(g: Geo, lod: Lod, tint: RGB, drop: boolean, r: Rng): void {
  const n = lod ? 4 : 6, W = .335, frame = (): Geo => g.layer('metal-paint', { tint, rough: .5, dirt: .5 }), blk = (): Geo => g.mat('black-rubber', { rough: .7 }), b = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, q: number): void => g.bar(x0, y0, z0, x1, y1, z1, q, n);
  for (const [z, turn] of [[-.5, 0], [.53, r.r(-.25, .25)]] as const) {
    g.push().move(0, W + .015, z).rotY(turn); blk(); g.tube(ring(W, lod ? 12 : 24), .017, lod ? 3 : 5, true); g.mat('steel', { metal: .7 }); g.tube(ring(W - .024, lod ? 12 : 24), .008, 3, true); g.bar(-.045, 0, 0, .045, 0, 0, .017, n);
    if (!lod) for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, s = k & 1 ? .02 : -.02; g.bar(s, Math.sin(a + .5) * .015, Math.cos(a + .5) * .015, 0, Math.sin(a) * (W - .02), Math.cos(a) * (W - .02), .0016, 3); }
    if (!drop) { blk(); g.tube(Array.from({ length: lod ? 6 : 12 }, (_, i): V3 => { const a = lerp(z > 0 ? .5 : -.1, z > 0 ? 2.8 : 3.3, i / (lod ? 5 : 11)); return [0, Math.sin(a) * (W + .035), Math.cos(a) * (W + .035)]; }), .016, 4); } g.pop();
  }
  const S: V3 = [0, .82, -.2], B: V3 = [0, .29, -.06], H: V3 = [0, drop ? .87 : .95, .33], h: V3 = [0, .74, .37]; frame();
  b(...B, ...S, .015); b(S[0], S[1] - .04, S[2] + .012, H[0], H[1] - .04, H[2], .015); b(...B, h[0], h[1] + .02, h[2], .018); b(...H, ...h, .019); for (const s of [-1, 1]) { b(.02 * s, .29, -.08, .055 * s, .35, -.5, .009); b(.012 * s, .78, -.2, .055 * s, .35, -.5, .008); b(.03 * s, .74, .37, .05 * s, .35, .53, .011); }
  g.mat('steel', { metal: .7 }); b(...S, 0, .93, -.235, .012); b(...H, 0, H[1] + .07, H[2] - .02, .012); blk(); limb(g, [[0, .945, -.36, .055], [0, .95, -.25, .045], [0, .945, -.1, .018]], n, lod ? 1 : 3);
  const y = H[1] + .07, z = H[2] + .04; g.mat('steel', { metal: .6 }); b(0, y, H[2] - .02, 0, y, z, .012);
  if (drop) { blk(); for (const s of [-1, 1]) g.tube([[0, y, z], [.18 * s, y, z], [.2 * s, y, z + .07], [.2 * s, y - .05, z + .13], [.2 * s, y - .13, z + .09], [.2 * s, y - .14, z + .01]], .013, n); }
  else { g.tube([[-.29, y + .02, z - .1], [-.18, y + .04, z - .02], [0, y, z], [.18, y + .04, z - .02], [.29, y + .02, z - .1]], .011, n); blk(); for (const s of [-1, 1]) b(.19 * s, y + .038, z - .025, .29 * s, y + .02, z - .1, .016); }
  g.mat('steel', { metal: .6, rough: .5 }); g.push().move(.045, .29, -.06).rotZ(-PI / 2); g.cyl(0, 0, 0, .006, .09, .09, lod ? 8 : 18, true, true); g.pop(); blk(); b(.05, .29, -.06, .06, .13, .0, .009); b(-.05, .29, -.06, -.06, .45, -.12, .009); b(.05, .12, .0, .14, .12, .0, .014); b(-.05, .46, -.12, -.14, .46, -.12, .014);
  if (!lod) { b(.046, .38, -.07, .05, .385, -.5, .004); b(.046, .2, -.05, .05, .315, -.5, .004); g.emit([1, .04, .02], .06); g.box(-.015, .7, -.275, .015, .73, -.262); }
}
/** Row of four Sheffield stands, 1 m apart. Variant 1 has bikes chained to it. */
export function cycleRack(g: Geo, lod: Lod, v: number): void {
  const i0 = g.nv, n = [10, 5, 3][lod], c = [5, 2, 1][lod];
  for (let k = 0; k < 4; k++) {
    g.push().move(-1.5 + k, 0, 0); g.mat('steel-galv', { metal: .7, rough: .4 }); if (lod === 2) { for (const [y0, z0, z1] of [[0, .345, .395], [0, -.395, -.345], [.72, -.345, .345]]) { g.side(z0, y0, z1, .77, 0, true); g.side(z0, y0, z1, .77, 0, false); } g.rect(-.025, 0, .025, .77, .37); g.push().rotY(PI); g.rect(-.025, 0, .025, .77, .37); g.pop(); g.pop(); continue; } const path: V3[] = [[0, 0, .37]]; for (let i = 0; i <= c; i++) path.push([0, .64 + Math.sin(i / c * PI / 2) * .13, .24 + Math.cos(i / c * PI / 2) * .13]); for (let i = c; i >= 0; i--) path.push([0, .64 + Math.sin(i / c * PI / 2) * .13, -.24 - Math.cos(i / c * PI / 2) * .13]); path.push([0, 0, -.37]); g.tube(path, .025, n); if (!lod) for (const z of [-.37, .37]) { g.cyl(0, z, 0, .008, .075, .075, 14); g.cyl(0, z, .008, .02, .034, .03, 12); } g.pop();
  }
  if (v) {
    const r = new Rng(77);
    for (const [x, tilt, dir, tint, drop] of [[-1.39, .05, 0, [.03, .05, .09], false], [.61, .055, 1, [.3, .31, .32], true], [1.38, -.06, 0, [.02, .09, .07], false]] as const) {
      g.push().move(x, 0, dir ? .08 : -.06).rotY(dir * PI).rotZ(dir ? -tilt : tilt);
      if (lod === 2) { g.mat('black-rubber'); for (const z of [-.5, .53]) hoop(g, z, .35, .335, .045); g.layer('metal-paint', { tint }); for (const s of [true, false]) { g.side(-.26, .8, .36, .83, 0, s); g.side(-.08, .3, -.04, .8, 0, s); } } else bicycle(g, lod, tint, drop, r); g.pop();
      if (lod < 2) { g.mat('black-plastic', { rough: .4 }); const X = Math.round(x + 1.5) - 1.5; g.push().move((x + X) / 2, .52, -.12).rotY(PI / 2).rotX(.2); g.tube([[0, 0, -.1], [.06, 0, -.1], [.08, 0, 0], [.06, 0, .1], [0, 0, .1]], .009, lod ? 4 : 6, true); g.pop(); }
    }
  }
  foot(g, i0, .2, .55);
}

/** One place of a hire-bike station: x 0 to .75, dock at the back, the bike's tail to the road. */
export function cycleDock(g: Geo, lod: Lod, v: number): void {
  const i0 = g.nv, C = .375; g.mat('iron-grey', { tint: [.2, .205, .21] }); if (lod === 2) g.box(0, 0, -.95, .75, .035, -.4, 55); else { g.box(0, 0, -.95, .75, .03, -.38, 55); g.mat('steel-galv'); for (const z of [-.93, -.4]) g.box(0, .03, z - .015, .75, .036, z + .015, 55); if (!lod) for (let k = 0; k < 9; k++) g.box(.05 + k * .08, .03, -.88, .062 + k * .08, .033, -.44, 55); }
  g.push().move(C, 0, -.68); g.layer('metal-paint', { tint: [.1, .105, .115], rough: .7, dirt: .4 }); const P: V2[] = [[-.2, .03], [.2, .03], [.12, .55], [.1, .78], [-.02, .84], [-.12, .8]];
  g.push().rotY(-PI / 2); g.prism(P.map(([a, b]): V2 => [a, b]), -.075, .075, true); g.pop();
  if (lod < 2) { g.mat('steel', { metal: .6, rough: .5 }); g.push().move(0, .66, .106).rotX(-.09); bv(g, lod, -.055, -.1, -.01, .055, .1, .012, .005); g.emit([.1, 1, .25], 1.2); g.rect(-.03, .06, -.014, .076, .0125); g.emit([1, .5, .05], .1); g.rect(-.008, .06, .008, .076, .0125); g.mat('black-rubber'); g.rect(-.02, -.04, .02, -.02, .0125); g.pop(); if (!lod) { g.mat('white-plastic'); g.rect(-.05, .3, .05, .42, .16); } }
  g.pop();
  if (!v) { foot(g, i0, .2, .55); return; }
  const n = lod ? 4 : 8, red = (o: Omit<MatDef, 'layer'> = {}): Geo => g.mat('red-plastic', { tint: [.5, .016, .014], rough: .45, ...o }), wht = (): Geo => g.mat('white-plastic', { dirt: .5 }), blk = (): Geo => g.mat('black-rubber', { rough: .7 }), R = .305, zf = -.3, zr = .82;
  g.push().move(C, 0, 0);
  if (lod === 2) { blk(); for (const z of [zf, zr]) hoop(g, z, R + .03, R + .02, .06); red(); g.box(-.05, .36, .6, .05, .68, 1.08, 23); g.box(-.03, .3, -.05, .03, .42, .6, 23); g.box(-.15, .86, -.42, .15, 1.0, -.2, 23); g.box(-.035, .4, -.18, .035, .92, -.08, 19); blk(); g.box(-.28, 1.03, -.14, .28, 1.08, -.06, 23); g.box(-.07, .94, .48, .07, 1.0, .8, 23); g.mat('grey-plastic'); g.box(-.02, .62, .54, .02, .95, .6, 19); g.pop(); return; }
  for (const z of [zf, zr]) { g.push().move(0, R + .03, z); blk(); g.tube(ring(R, lod ? 12 : 24), .026, lod ? 4 : 7, true); g.mat('grey-plastic'); g.tube(ring(R - .035, lod ? 12 : 24), .012, 4, true); g.bar(-.06, 0, 0, .06, 0, 0, .045, n); if (!lod) for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; g.bar(k & 1 ? .03 : -.03, 0, 0, 0, Math.sin(a) * (R - .03), Math.cos(a) * (R - .03), .002, 3); } g.pop(); }
  // guards: a red skirt over the back wheel with a white flash, a stub over the front one
  for (const s of [-1, 1]) { g.push().move(.045 * s, R + .03, zr); const o: V2[] = [[0, 0]], m = lod ? 6 : 12; for (let i = 0; i <= m; i++) { const a = lerp(-.15, 2.75, i / m); o.push([Math.cos(a) * (R + .05), Math.sin(a) * (R + .05)]); } g.rotY(-PI / 2); red(); g.prism(o, -.004, .004, true, !lod); wht(); g.prism([[-.29, .02], [.31, .02], [.27, .1], [-.27, .1]], -.0055, .0055, true, false); g.pop(); }
  const arc = (z: number, a0: number, a1: number, w: number): void => { const m = lod ? 6 : 14; skin(g, 2, m, (i, j) => { const a = lerp(a0, a1, j / m), q = R + .05 + (i === 1 ? .012 : 0); return [(i - 1) * w, R + .03 + Math.sin(a) * q, z + Math.cos(a) * q]; }); }; red(); arc(zr, -.15, 2.9, .05); arc(zf, .5, 2.9, .042);
  red(); limb(g, [[0, .62, -.1, .034], [0, .42, .1, .04], [0, .3, .32, .045], [0, .34, .8, .02]], n, lod ? 1 : 4); limb(g, [[0, .3, .36, .035], [0, .56, .48, .03], [0, .74, .53, .024]], n, lod ? 1 : 2); limb(g, [[0, .9, -.13, .03], [0, .6, -.1, .032]], n, 1); for (const s of [-1, 1]) g.tube([[.045 * s, .62, -.13], [.055 * s, .48, -.22], [.055 * s, R + .03, zf]], .016, n);
  g.mat('grey-plastic'); g.bar(0, .7, .52, 0, .95, .59, .016, n); blk(); limb(g, [[0, .985, .75, .085], [0, .985, .62, .07], [0, .98, .48, .03]], n, lod ? 1 : 3); limb(g, [[0, .9, -.13, .035], [0, 1.02, -.12, .035]], n, 1); g.tube([[-.3, 1.06, .02], [-.2, 1.08, -.07], [0, 1.04, -.12], [.2, 1.08, -.07], [.3, 1.06, .02]], .016, n);
  // front carrier, chain case, pedals, lamps
  red(); g.push().move(0, .86, -.3).rotX(-.12); bv(g, lod, -.15, 0, -.16, .15, .022, .1, .006, true); wht(); bv(g, lod, -.15, .02, -.165, .15, .2, -.15, .006, true); for (const s of [-1, 1]) g.bar(.14 * s, .02, .09, .14 * s, .19, -.15, .008, n); g.pop();
  g.mat('grey-plastic'); g.push().move(.055, 0, 0); limb(g, [[0, .3, .34, .055], [0, .31, .58, .04], [0, .33, .8, .045]], n, 1); g.pop(); blk(); for (const s of [-1, 1]) { g.bar(.09 * s, .3, .34, .1 * s, .3 - .15 * s, .4, .012, n); g.bar(.09 * s, .3 - .15 * s, .4, .19 * s, .3 - .15 * s, .4, .02, n); }
  g.emit([1, .96, .85], 1.6, 'night'); g.push().move(0, .8, -.47).rotY(PI); g.rect(-.025, -.02, .025, .02, 0); g.pop(); g.emit([1, .03, .015], 2.4, 'night'); g.rect(-.03, .62, .03, .655, zr + .3); g.pop(); foot(g, i0, .2, .55);
}
