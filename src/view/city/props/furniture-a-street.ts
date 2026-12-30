import { F, type Geo } from '../kit/geo';
import { pr } from '../kit/print';
import type { PropLib } from '../kit/prop';
import { at, facet, pipe, rod, sticker, turn, fit, L, plate, plateOn, post, Q, settle, cap, loft, type Lod, type P2, type P3 } from './furniture-a-util';

// ---- bollards ---------------------------------------------------------
/** Cast-iron cannon pattern: ringed barrel with a ball in its mouth. */
const cannon = (g: Geo, lod: Lod): void => {
  turn(g.mat('iron-black'), L<P2[]>(lod,
    [[.142, 0], [.142, .05], [.136, .062], [.122, .075], [.116, .1], [.112, .3], [.106, .46], [.112, .468], [.115, .48], [.112, .492], [.103, .5], [.094, .74], [.1, .748], [.103, .76], [.1, .772], [.092, .78], [.088, .86], [.098, .872], [.106, .89], [.106, .908], [.098, .922], [.078, .93], [.074, .94], [.08, .965], [.076, .995], [.06, 1.022], [.034, 1.04], [0, 1.047]],
    [[.142, 0], [.142, .05], [.116, .1], [.106, .46], [.115, .48], [.094, .74], [.103, .76], [.088, .86], [.106, .9], [.075, .935], [.076, .99], [.04, 1.036], [0, 1.047]],
    [[.13, 0], [.118, .09], [.092, .86], [.108, .9], [.07, 1.0], [0, 1.047]]), L(lod, 22, 9, 5));
};
/** Tapered square casting with a white band and a pyramid top. */
const city = (g: Geo, lod: Lod): void => {
  g.mat('iron-black');
  if (lod === 2) { facet(g, [[.1, 0], [.073, .74]], 4); g.mat('iron-white').push(); facet(g, [[.073, .74], [.07, .84]], 4); g.pop(); g.mat('iron-black'); facet(g, [[.07, .84], [.085, .93], [0, 1.02]], 4); return; }
  // eight-sided section with narrow corners gives the cast arris
  const sec = (h: number, c: number): P2[] => [[h, -h + c], [h, h - c], [h - c, h], [-h + c, h], [-h, h - c], [-h, -h + c], [-h + c, -h], [h - c, -h]];
  const run = (pts: readonly P2[]): void => at(g, 0, 0, 0, () => { for (let i = 0; i + 1 < pts.length; i++) loft(g, sec(pts[i][0], pts[i][0] * .16), pts[i][1], sec(Math.max(.002, pts[i + 1][0]), Math.max(.002, pts[i + 1][0]) * .16), pts[i + 1][1]); }, 0, -Q);
  run([[.118, 0], [.118, .1], [.108, .118], [.098, .13], [.074, .735]]);
  g.mat('iron-white', { dirt: .55 }); run([[.074, .735], [.0755, .737], [.0722, .838], [.0705, .84]]);
  g.mat('iron-black'); run([[.0705, .84], [.069, .87], [.084, .885], [.088, .895], [.088, .925], [.078, .938], [.02, .998], [0, 1.004]]);
  if (lod === 0) for (let k = 0; k < 4; k++) at(g, 0, 0, 0, () => g.poly([[-.052, .2, .0962], [.052, .2, .0962], [.043, .68, .0772], [-.043, .68, .0772]]), k * Q);
};
/** Brushed stainless tube with a turned groove. */
const stainless = (g: Geo, lod: Lod): void => {
  if (lod === 0) turn(g.mat('black-rubber'), [[.09, 0], [.086, .005], [.06, .007]], 20);
  turn(g.mat('steel', { rough: .3, dirt: .35 }), L<P2[]>(lod,
    [[.057, 0], [.057, .845], [.053, .85], [.053, .872], [.057, .877], [.057, .975], [.054, .988], [.046, .996], [0, 1.0]],
    [[.057, 0], [.057, .845], [.053, .86], [.057, .877], [.057, .98], [.046, .996], [0, 1]],
    [[.06, 0], [.06, .985], [0, 1]]), L(lod, 24, 10, 5));
  if (lod < 2) turn(g.layer('plain', { tint: [.6, .6, .57], rough: .4, dirt: .4 }), [[.0535, .852], [.0535, .87]], L(lod, 24, 10, 5));
};
/** Recycled plastic made to look like an oak post. */
const plastic = (g: Geo, lod: Lod): void => {
  const w = .075, h = 1.0; g.layer('wood-paint', { tint: [.055, .034, .021], rough: 1.1, dirt: .55 });
  if (lod === 2) { facet(g, [[w, 0], [w, h - .05], [0, h]], 4); g.mat('white-plastic').box(-w * .5, .79, w, w * .5, .85, w + .004, F.pz); return; }
  g.bevel(-w, 0, -w, w, h - .05, w, .009); facet(g, [[w - .009, h - .0505], [w * .82, h - .025], [.012, h - .004], [0, h - .003]], 4);
  if (lod === 0) for (let k = 0; k < 4; k++) at(g, 0, 0, 0, () => { g.layer('plain', { tint: [.016, .01, .007], rough: .95, dirt: .5 }); for (const x of [-.04, -.012, .021, .047]) g.rect(x - .0016, .05, x + .0016, h - .1 - Math.abs(x) * .8, w + .0006, .7); }, k * Q);
  for (const t of [0, Math.PI]) at(g, 0, 0, 0, () => { g.mat('grey-plastic').box(-.03, .78, w - .001, .03, .86, w + .004, F.all & ~F.nz); g.layer('plain', { tint: [.75, .75, .72], rough: .25, dirt: .3 }).rect(-.025, .785, .025, .855, w + .0048); }, t);
};
/** Top edge of the refuge bollard, right to left: a superellipse, nearly flat in the middle. */
const crown = (t: number, w: number, d: number): P2 => { const a = t * Math.PI, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** .55 * w, .98 - d + .13 * s ** .55]; };
/** Lit keep-left bollard of a traffic island: pale plastic shell over a grey base. */
const keepLeft = (g: Geo, lod: Lod): void => {
  const W = .4, D = .2, uv = pr('keep-left');
  if (lod === 2) { g.mat('white-plastic', { tint: [.7, .68, .5] }); g.box(-W / 2, .12, -D / 2, W / 2, 1.1, D / 2, F.all & ~F.ny); g.mat('grey-plastic').box(-W / 2 - .03, 0, -D / 2 - .03, W / 2 + .03, .12, D / 2 + .03, F.all & ~F.ny); }
  else {
    g.mat('black-rubber').bevel(-W / 2 - .05, 0, -D / 2 - .05, W / 2 + .05, .05, D / 2 + .05, .012);
    g.mat('grey-plastic').bevel(-W / 2 - .018, .045, -D / 2 - .018, W / 2 + .018, .17, D / 2 + .018, .02);
    // Shell: arched outline, tapering front to back
    const n = L(lod, 12, 7, 2), o: P2[] = [[-W / 2, .165], [W / 2, .165]]; for (let i = 0; i <= n; i++) o.push(crown(i / n, W / 2, 0));
    const s = o.map(([x, y]): P2 => [x * .9, .165 + (y - .165) * .985]);
    g.layer('plain', { tint: [.72, .5, .06], rough: .45, dirt: .55 }); loft(g, o, -D / 2 + .03, o, D / 2 - .03);
    g.mat('white-plastic', { tint: [.74, .73, .66] }); for (const t of [0, Math.PI]) at(g, 0, 0, 0, () => { loft(g, o, D / 2 - .03, s, D / 2); }, t);
  }
  for (const t of [0, Math.PI]) at(g, 0, 0, 0, () => {
    // the lit face, then the disc
    const z = D / 2 + (lod === 2 ? .004 : 0), n = L(lod, 12, 7, 2);
    if (lod < 2) { const o: P2[] = [[-W * .45, .165], [W * .45, .165]]; for (let i = 0; i <= n; i++) { const p = crown(i / n, W * .45, 0); o.push([p[0], .165 + (p[1] - .165) * .985]); } g.emit([1, .95, .82], .55, 'night'); cap(g, o, z); }
    else g.emit([1, .95, .82], .55, 'night').rect(-W * .45, .17, W * .45, 1.08, z);
    g.print(uv, -.15, .72, .15, 1.02, z + .005, 1.3, 'night');
    if (lod === 0) { g.mat('grey-plastic'); for (const x of [-.15, .15]) at(g, x, .2, z, () => turn(g, [[.012, 0], [.01, .005], [0, .006]], 6), 0, Q); }
  }, t);
};

// ---- railings: module 1.2 m, each end owns half a post --------------------
const M = 1.2;
/** Half of a post of half width w on both module ends. */
const ends = (f: (x0: number, x1: number, cx: number) => void, w: number): void => { f(0, w, 0); f(M - w, M, M); };
/** Galvanised pedestrian guard rail with the see-through gap at the top. */
const guard = (g: Geo, lod: Lod): void => {
  g.mat('steel-galv');
  if (lod === 2) {
    ends((a, b) => g.box(a, 0, -.024, b, 1.03, .024, F.pz | F.nz), .025); for (const [a, b] of [[.95, 1.0], [.79, .82], [.12, .16]]) g.box(0, a, -.02, M, b, .02, F.pz | F.nz);
    for (let i = 0; i < 9; i++) { const x = .12 + i * .12; g.box(x - .007, .16, 0, x + .007, .8, 0, F.pz | F.nz); } return;
  }
  ends((a, b) => { g.box(a, 0, -.025, b, 1.03, .025); }, .025);
  const e = lod === 0 ? .006 : 0; for (const [a, b, d] of [[.95, 1.0, .02], [.79, .82, .015], [.12, .16, .015]]) { if (e) g.bevel(.024, a, -d, M - .024, b, d, e, true); else g.box(.024, a, -d, M - .024, b, d, F.pz | F.nz | F.py | F.ny); }
  for (let i = 0; i < 10; i++) { const x = .072 + i * .1173, z = i % 2 ? .012 : -.012; rod(g, x, .155, z, x, .795, z, .0075, L(lod, 6, 3, 3)); }
  if (lod === 0) { for (const x of [.3, .9]) rod(g, x, .815, 0, x, .955, 0, .0075, 6); g.mat('concrete', { tint: [.5, .5, .5] }).box(0, 0, -.055, .07, .008, .055, F.py | F.px | F.pz | F.nz); g.box(M - .07, 0, -.055, M, .008, .055, F.py | F.nx | F.pz | F.nz); }
};
/** Half of a turned shape, cut on the plane x = 0 with the cut closed; `s` is the side that stays. */
const half = (g: Geo, pts: readonly P2[], n: number, cx: number, s: 1 | -1): void => at(g, cx, 0, 0, () => {
  for (let i = 0; i + 1 < pts.length; i++) { const [r0, y0] = pts[i], [r1, y1] = pts[i + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = (r0 - r1) / l; for (let k = 0; k < n; k++) { const V = (j: number, r: number, y: number): number => { const a = (s > 0 ? 0 : Math.PI) + (j / n) * Math.PI, sn = Math.sin(a), c = Math.cos(a); return g.v(sn * r, y, c * r, sn * nr, ny, c * nr, a * r, y); }; const p = [V(k, r0, y0), V(k + 1, r0, y0), V(k + 1, r1, y1), V(k, r1, y1)]; g.tri(p[0], p[1], p[2]); g.tri(p[0], p[2], p[3]); } }
  const o = pts.filter((p) => p[0] > 1e-5); at(g, 0, 0, 0, () => g.prism([...o, ...o.slice().reverse().map(([r, y]): P2 => [-r, y])], 0, 0, false, false), -s * Q);
});
/** Black heritage guard rail: ball-topped posts, two rails, slim balusters. */
const heritage = (g: Geo, lod: Lod): void => {
  g.mat('iron-black');
  if (lod === 2) { ends((a, b) => g.box(a, 0, -.03, b, 1.12, .03, F.pz | F.nz), .032); for (const [a, b] of [[.93, .975], [.14, .18]]) g.box(0, a, -.014, M, b, .014, F.pz | F.nz | F.py); for (let i = 0; i < 8; i++) { const x = .15 + i * .1286; g.box(x - .008, .18, 0, x + .008, .93, 0, F.pz | F.nz); } return; }
  const p: P2[] = L<P2[]>(lod, [[.058, 0], [.058, .06], [.045, .09], [.04, .12], [.034, .2], [.032, .86], [.04, .875], [.04, .99], [.032, 1.0], [.024, 1.015], [.024, 1.03], [.042, 1.055], [.048, 1.085], [.042, 1.115], [.02, 1.133], [0, 1.136]], [[.056, 0], [.036, .12], [.032, .86], [.04, .93], [.024, 1.02], [.048, 1.085], [0, 1.136]], []);
  half(g, p, L(lod, 9, 4, 2), 0, 1); half(g, p, L(lod, 9, 4, 2), M, -1);
  if (lod === 0) { g.bevel(.03, .93, -.024, M - .03, .972, .024, .008, true); g.bevel(.03, .14, -.018, M - .03, .176, .018, .006, true); } else { g.box(.03, .93, -.024, M - .03, .972, .024, F.pz | F.nz | F.py | F.ny); g.box(.03, .14, -.018, M - .03, .176, .018, F.pz | F.nz | F.py | F.ny); }
  for (let i = 0; i < 8; i++) { const x = .15 + i * .1286; rod(g, x, .17, 0, x, .935, 0, .009, L(lod, 6, 3, 3)); if (lod === 0) { turn(g, [[.009, .54], [.017, .552], [.017, .568], [.009, .58]], 8, x, 0); } }
};
/** Area railings: spear heads on a stone kerb, an urn on the standard. */
const spears = (g: Geo, lod: Lod): void => {
  const top = .16; g.mat('stone', { tint: [.6, .58, .53], dirt: .7 });
  if (lod === 0) { g.profile([[.13, 0], [.13, top - .02], [.115, top], [0, top]], 0, M); at(g, M, 0, 0, () => g.profile([[.13, 0], [.13, top - .02], [.115, top], [0, top]], 0, M), Math.PI); } else g.box(0, 0, -.13, M, top, .13, lod === 2 ? F.pz | F.nz | F.py : F.all & ~F.ny);
  g.mat('iron-black');
  if (lod === 2) { g.box(0, 1.0, -.02, M, 1.03, .02, F.pz | F.nz | F.py); for (let i = 0; i < 10; i++) { const x = .06 + i * .12, w = i === 5 ? .018 : .011, h = i === 5 ? 1.36 : 1.24; g.poly([[x - w, top, 0], [x + w, top, 0], [x + w * .8, h, 0], [x - w * .8, h, 0]]); g.poly([[x + w, top, 0], [x - w, top, 0], [x - w * .8, h, 0], [x + w * .8, h, 0]]); } return; }
  if (lod === 0) g.bevel(0, 1.005, -.021, M, 1.02, .021, .003, true); else g.box(0, 1.005, -.021, M, 1.02, .021, F.pz | F.nz | F.py | F.ny | F.px | F.nx);
  g.box(0, .3, -.018, M, .312, .018, F.pz | F.nz | F.py | F.ny | F.px | F.nx);
  for (let i = 0; i < 10; i++) {
    const x = .06 + i * .12;
    if (i === 5) {
      facet2(g, x, .0165, top, 1.1, lod);
      turn(g, L<P2[]>(lod, [[.017, 1.08], [.03, 1.095], [.03, 1.108], [.018, 1.12], [.016, 1.14], [.036, 1.175], [.043, 1.21], [.04, 1.245], [.024, 1.27], [.018, 1.28], [.026, 1.29], [.018, 1.31], [.008, 1.345], [0, 1.36]], [[.017, 1.08], [.03, 1.1], [.016, 1.13], [.043, 1.21], [.02, 1.275], [.02, 1.3], [0, 1.36]], []), L(lod, 14, 6, 4), x);
      if (lod === 0) pipe(g, [[x, 1.0, -.01], [x, .8, -.1], [x, .45, -.2], [x, top, -.24]], .009, 5); continue;
    }
    rod(g, x, top - .005, 0, x, 1.12, 0, .0105, L(lod, 7, 4, 3));
    if (lod === 0) { turn(g, [[.0105, .985], [.017, .992], [.017, 1.03], [.0105, 1.04]], 8, x); turn(g, [[.0105, 1.1], [.018, 1.108], [.018, 1.117], [.011, 1.124]], 8, x); at(g, x, 0, 0, () => { g.scale(1, 1, .5); facet(g, [[.008, 1.12], [.021, 1.155], [.017, 1.19], [0, 1.262]], 4, 0); }); }
    else at(g, x, 0, 0, () => { g.scale(1, 1, .5); facet(g, [[.009, 1.11], [.021, 1.155], [0, 1.262]], 4, 0); });
  }
};
/** Square bar. */
const facet2 = (g: Geo, x: number, w: number, y0: number, y1: number, lod: Lod): void => { if (lod === 0) g.bevel(x - w, y0, -w, x + w, y1, w, .003); else g.box(x - w, y0, -w, x + w, y1, w, F.pz | F.nz | F.px | F.nx); };

// ---- signs ---------------------------------------------------------------
/** Small swan-neck light over a sign that has to be lit at night. */
const signLight = (g: Geo, lod: Lod, y: number, r: number): void => {
  if (lod < 2) pipe(g.mat('iron-black'), [[0, y - .12, r * .6], [0, y + .02, r + .02], [0, y + .07, .14], [0, y + .06, .26]], .011, L(lod, 6, 3, 3));
  g.mat('iron-black'); g.box(-.15, y + .03, .22, .15, y + .062, .31, lod === 2 ? F.pz | F.py | F.nz : F.all & ~F.ny); g.emit([1, .86, .68], 9, 'night').flat(-.14, .228, .14, .302, y + .029, false);
};
const DISC = { round: true } as const;
const sign = (g: Geo, lod: Lod, v: number): void => {
  const r = .038, hs = [3.05, 2.98, 2.95, 2.85, 2.92, 3.15, 2.9, 3.1], black = v === 2 || v === 4 || v === 6, h = hs[v], back = 'iron-grey', S = (name: string, w: number, m: number): P2 => fit(name, w, m);
  const P = (name: string, y: number, w: number, m: number, o = {}): number => { const [a, b] = S(name, w, m); plate(g, lod, name, y, a, b, { back, pole: r, ...o }); return b; };
  const clips: number[] = [];
  if (v === 0) { P('no-entry', 2.62, .6, .6, { ...DISC, glow: .16 }); signLight(g, lod, 2.95, r); clips.push(2.46, 2.78); }
  if (v === 1) { P('no-left', 2.6, .6, .6, DISC); clips.push(2.44, 2.76); }
  if (v === 2) { const b = P('one-way', 2.6, .62, .6); clips.push(2.6 - b * .27, 2.6 + b * .27); }
  if (v === 3) { P('limit-20', 2.52, .5, .5, DISC); clips.push(2.39, 2.65); at(g, 0, 0, 0, () => plate(g, lod, 'limit-20', 2.52, .5, .5, { ...DISC, back, pole: r }), Math.PI); }
  if (v === 4) { const b = P('parking-permit', 2.58, .36, .46), c = S('parking-meter', .36, .4)[1]; P('parking-meter', 2.58 - b / 2 - .03 - c / 2, .36, .4); clips.push(2.7, 2.2); }
  if (v === 5) { const b = P('bus-lane', 2.68, .66, .75), c = S('camera', .5, .3)[1]; P('camera', 2.68 - b / 2 - .035 - c / 2, .5, .3); clips.push(2.68 - b * .27, 2.68 + b * .27); }
  if (v === 6) { const b = P('loading-only', 2.55, .42, .5); clips.push(2.55 - b * .27, 2.55 + b * .27); }
  if (v === 7) { P('congestion-charge', 2.72, .62, .62, DISC); const c = S('camera', .5, .3)[1]; P('camera', 2.38 - c / 2, .5, .3); clips.push(2.56, 2.88); }
  post(g, lod, h, r, black ? 'iron-black' : 'iron-grey', clips);
  if (lod === 0) { // what every London pole collects: a tie, a torn sticker
    g.mat('white-plastic', { tint: [.5, .49, .44], dirt: .6 }); plateOn(g, r, 1.42 + (v % 3) * .13, 1.5 + (v % 3) * .13, .3 + v, 1.1 + v, 3, .0008); turn(g.mat('black-plastic'), [[r, 1.9], [r + .003, 1.9], [r + .003, 1.906], [r, 1.906]], 12);
    if (v === 2 || v === 5) sticker(g, r, 1.62, v === 2 ? .5 : -.9, .085);
  }
};
const rank = (g: Geo, lod: Lod): void => {
  const r = .044, h = 3.0, [w, k] = fit('taxi-rank', .62, .62); post(g, lod, h, r, 'iron-black', [2.6 - k * .27, 2.6 + k * .27]);
  plate(g, lod, 'taxi-rank', 2.6, w, k, { pole: r, glow: .14, back: 'iron-black' }); at(g, 0, 0, 0, () => plate(g, lod, 'taxi-rank', 2.6, w, k, { pole: r, glow: .14, back: 'iron-black' }), Math.PI);
  if (lod === 0) { g.mat('white-plastic', { tint: [.5, .49, .44], dirt: .6 }); plateOn(g, r, 1.5, 1.62, -.6, .6, 4, .001); }
};

export const STREET: PropLib = {
  bollard: { variants: 5, far: [12, 38, 150], build: (g, lod, v) => { [cannon, city, stainless, plastic, keepLeft][v](g, lod); settle(g, .22, .45); } },
  railing: { variants: 3, module: M, far: [12, 40, 170], build: (g, lod, v) => { [guard, heritage, spears][v](g, lod); settle(g, .2, .5); } },
  'sign-post': { variants: 8, far: [14, 45, 200], build: (g, lod, v) => { sign(g, lod, v); settle(g); } },
  'cab-rank': { variants: 1, far: [14, 45, 200], build: (g, lod) => { rank(g, lod); settle(g); } },
};
