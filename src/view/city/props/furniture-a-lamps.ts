import { F, type Geo } from '../kit/geo';
import type { RGB } from '../kit/mats';
import type { PropLib } from '../kit/prop';
import { at, cap, pipe, rod, turn, facet, fluted, inset, L, loft, pane, path, plateOn, Q, rr, settle, spiral, TAU, wash, yz, type Lod, type P2, type P3 } from './furniture-a-util';

/** Light colours, linear: LED street lantern, warm heritage LED, gas mantle. */
const LED: RGB = [1, .83, .62], WARM: RGB = [1, .7, .42], GAS: RGB = [1, .58, .25];
/** Old copper, half brown, half green. */
const copper = (g: Geo): Geo => g.layer('metal-paint', { tint: [.1, .13, .105], rough: .9, metal: .2, dirt: .5 });

/** Gilding that has seen some winters. */
const gilt = (g: Geo): Geo => g.mat('gold-leaf', { tint: [.5, .33, .12], rough: .42, dirt: .35 });

/** Flat LED lantern, fixed at the origin and reaching out along +z. */
const led = (g: Geo, lod: Lod, len: number, w: number, col: RGB, power: number): void => {
  const z0 = len * .3, z1 = len * .93, e = w * .33;
  g.mat('iron-black');
  if (lod === 2) { g.box(-w * .47, 0, 0, w * .47, .062, len); g.emit(col, power, 'night').box(-e, -.009, z0, e, 0, z1, F.all & ~F.py); return; }
  const o = rr(w, len, .055, L(lod, 4, 1, 1), 0, len / 2).map(([x, y]): P2 => [x * (.74 + .26 * Math.min(1, y / len * 1.7)), y]), t = inset(o, .034);
  at(g, 0, 0, 0, () => { cap(g, o, 0); loft(g, o, -.028, o, 0); loft(g, t, -.064, o, -.028); cap(g, t, -.064, false); }, 0, Q);
  if (lod === 0) for (let i = -2; i <= 2; i++) g.box(i * .032 - .004, .062, len * .42, i * .032 + .004, .078, len * .88, F.all & ~F.ny);
  g.bevel(-.042, -.012, -.07, .042, .05, .09, .012, true);
  turn(g.mat('grey-plastic'), [[.04, .06], [.04, .12], [.033, .137], [0, .142]], L(lod, 14, 6, 4), 0, len * .3);
  const m = (z0 + z1) / 2; for (const [a, b] of [[z0, m - .008], [m + .008, z1]]) g.emit(col, power, 'night').box(-e, -.009, a, e, 0, b, F.all & ~F.py);
};
/** Slim steel column: flared root, wide base with a door, shoulder, long taper. `door` is the way the door faces. */
const column = (g: Geo, lod: Lod, h: number, r: number, top: number, door: number): void => {
  const s = r * .72;
  turn(g.mat('iron-black'), L<P2[]>(lod,
    [[.118, 0], [.118, .012], [.1, .024], [r + .008, .06], [r, .11], [r, .3], [r, 1.4], [r * .95, 1.47], [s + .004, 1.58], [s, 1.66], [(s + top) / 2, (1.66 + h) / 2], [top, h]],
    [[.116, 0], [r + .008, .05], [r, .3], [r, 1.42], [s, 1.62], [top, h]],
    [[r * 1.12, 0], [r * 1.06, 1.45], [s * 1.06, 1.62], [top * 1.1, h]]), L(lod, 18, 8, 4));
  if (lod < 2) at(g, 0, 0, 0, () => {
    plateOn(g, r, .52, 1.04, -.62, .62, L(lod, 6, 2, 1), .005);
    if (lod === 0) {
      g.mat('black-rubber'); plateOn(g, r, .512, .52, -.66, .66, 5, .0015); plateOn(g, r, 1.04, 1.048, -.66, .66, 5, .0015);
      g.mat('steel'); at(g, 0, .97, r + .005, () => turn(g, [[.012, 0], [.009, .005], [0, .006]], 3), 0, Q);
      g.mat('white-plastic', { tint: [.62, .6, .5] }); plateOn(g, r * .72, 1.95, 2.08, -.42, .42, 3, .0015);
      g.mat('black-plastic'); for (const y of [2.05, 2.015, 1.98]) plateOn(g, r * .72 + .0015, y - .011, y + .009, -.16, .16, 1, .001);
    }
  }, door);
};
/** 6 m and 8 m columns with a flat lantern on a short arm. */
const modern = (g: Geo, lod: Lod, h: number, out: number, r: number): void => {
  column(g, lod, h, r, .042, out > .7 ? Q * 1.15 : -Q * 1.15);
  const n = L(lod, 10, 5, 4);
  if (lod < 2) turn(g.mat('iron-black'), [[.042, h - .3], [.05, h - .29], [.05, h - .01], [.034, h + .018], [0, h + .024]], L(lod, 14, 7, 4));
  const up = out * .13, arm = (t: number): P3 => [0, h - .13 + up * Math.sin(t * Q), .03 + t * (out - .03)];
  pipe(g.mat('iron-black'), path(L(lod, 8, 4, 1), arm), .027, L(lod, n, 5, 3));
  if (lod === 0 && out > .7) rod(g, 0, h - .62, .04, 0, h - .06, out * .52, .009, 6);
  at(g, 0, h - .13 + up, out, () => led(g, lod, out > .7 ? .68 : .58, out > .7 ? .3 : .27, LED, out > .7 ? 38 : 34), 0, -.05);
};

/** Bell-shaped hanging lantern: black canopy over opal glass. Hangs from the origin. */
const bell = (g: Geo, lod: Lod, s: number, col: RGB, power: number): void => {
  const n = L(lod, 20, 9, 4), S = (p: P2[]): P2[] => p.map(([r, y]) => [r * s, y * s]), n0 = g.nv;
  turn(g.emit(col, power, 'night'), S(L<P2[]>(lod, [[0, -.7], [.06, -.694], [.105, -.67], [.135, -.62], [.15, -.54], [.155, -.44], [.155, -.37]], [[0, -.7], [.1, -.67], [.145, -.56], [.155, -.37]], [[0, -.7], [.135, -.6], [.15, -.36]])), n);
  const y0 = g.m[10] - .7 * s; wash(g, n0, (_x, y) => { const t = (y - y0) / (.33 * s); return 1.25 - .55 * t; });
  turn(g.mat('iron-black'), S(L<P2[]>(lod,
    [[.153, -.38], [.21, -.365], [.226, -.35], [.226, -.335], [.205, -.315], [.17, -.25], [.115, -.195], [.075, -.17], [.07, -.12], [.082, -.112], [.082, -.098], [.05, -.075], [.03, -.05], [.022, 0]],
    [[.15, -.375], [.226, -.35], [.17, -.25], [.075, -.17], [.075, -.11], [.022, -.04], [.02, 0]],
    [[.225, -.35], [.075, -.17], [0, -.06]])), n);
  if (lod === 0) {
    for (let k = 0; k < 6; k++) at(g, 0, 0, 0, () => pipe(g, ([[.157, -.37], [.157, -.45], [.152, -.545], [.137, -.625], [.108, -.676], [.03, -.703]] as P2[]).map(([r, y]): P3 => [0, y * s, r * s]), .0055 * s, 4), k / 6 * TAU);
    turn(g, S([[0, -.735], [.014, -.73], [.02, -.715], [.012, -.7]]), 8);
  }
};
/** Opal globe under a black hat. Hangs from the origin. */
const globe = (g: Geo, lod: Lod, r: number, col: RGB, power: number): void => {
  const n = L(lod, 22, 10, 5), c = -.17 - r * .9, n0 = g.nv, y0 = g.m[10] + c, ring: P2[] = [], m = L(lod, 11, 5, 2);
  for (let i = 0; i <= m; i++) { const a = (i / m) * 2.62; ring.push([i ? Math.sin(a) * r : 0, c - Math.cos(a) * r]); }
  turn(g.emit(col, power, 'night'), ring, n); wash(g, n0, (_x, y) => 1.02 - .24 * (y - y0) / r);
  turn(g.mat('iron-black'), L<P2[]>(lod,
    [[r * .5, -.176], [r * 1.12, -.2], [r * 1.16, -.192], [r * 1.1, -.178], [r * .7, -.135], [.07, -.115], [.05, -.1], [.05, -.05], [.062, -.045], [.062, -.032], [.036, -.02], [.028, 0]],
    [[r * .5, -.176], [r * 1.14, -.196], [r * .7, -.135], [.05, -.1], [.05, -.03], [.028, 0]],
    [[r * 1.12, -.19], [0, -.09]]), n);
};

/** Heritage column with a scrolled bracket and a hanging bell lantern. */
const bracket = (g: Geo, lod: Lod): void => {
  g.mat('iron-black');
  if (lod === 2) { facet(g, [[.17, 0], [.132, 1.0], [.066, 1.1], [.05, 5.85]], 4); pipe(g, yz([[.02, 5.3], [.82, 5.68]]), .026, 3); at(g, 0, 5.66, .82, () => bell(g, lod, 1, WARM, 11.8)); return; }
  facet(g, L<P2[]>(lod, [[.205, 0], [.205, .05], [.19, .07], [.168, .1], [.16, .13], [.16, .19], [.15, .22], [.132, .82], [.146, .86], [.158, .88], [.158, .92], [.13, .955], [.1, .99], [.088, 1.05]], [[.205, 0], [.19, .07], [.16, .13], [.132, .82], [.158, .9], [.088, 1.03]], []), 8);
  const n = L(lod, 18, 8, 4);
  turn(g, [[.088, 1.04], [.098, 1.06], [.098, 1.085], [.074, 1.12]], n);
  if (lod === 0) fluted(g, 1.12, 5.08, .074, .05, 10); else turn(g, [[.072, 1.1], [.049, 5.1]], n);
  turn(g, L<P2[]>(lod, [[.05, 2.98], [.064, 2.99], [.07, 3.01], [.064, 3.03], [.05, 3.04]], [[.05, 2.98], [.07, 3.01], [.05, 3.04]], []), n);
  turn(g, L<P2[]>(lod, [[.05, 5.06], [.066, 5.08], [.07, 5.11], [.056, 5.13], [.05, 5.16], [.05, 5.62], [.064, 5.64], [.064, 5.67], [.04, 5.7], [.028, 5.74]], [[.05, 5.06], [.07, 5.1], [.05, 5.16], [.05, 5.6], [.064, 5.66], [.028, 5.74]], []), n);
  turn(gilt(g), [[.022, 5.735], [.046, 5.765], [.05, 5.8], [.03, 5.84], [.01, 5.93], [0, 5.95]], L(lod, 12, 6, 4));
  pipe(g.mat('iron-black'), path(L(lod, 14, 6, 2), (t) => [0, 5.24 + .44 * Math.sin(t * Q), .045 + .775 * (1 - Math.cos(t * Q))]), .022, L(lod, 8, 5, 3));
  pipe(g, yz([[.04, 5.17], [.1, 5.2], [.17, 5.217], ...spiral(.27, 5.375, .155, .026, -Q, 5.4, L(lod, 24, 11, 5))]), .011, L(lod, 6, 3, 3));
  pipe(g, yz(spiral(.62, 5.79, .115, .02, -1.5, 4.9, L(lod, 20, 9, 5))), .009, L(lod, 6, 3, 3));
  if (lod === 0) { g.sphere(0, 5.68, .82, .034, 10); at(g, 0, .3, 0, () => { g.bevel(-.05, 0, .148, .05, .36, .154, .003); g.mat('steel').box(-.006, .3, .153, .006, .312, .157); }, -Q); }
  at(g, 0, 5.66, .82, () => bell(g, lod, 1, WARM, 10));
};
/** Swan-neck column with an opal globe. */
const swan = (g: Geo, lod: Lod): void => {
  const n = L(lod, 18, 8, 4), h = 4.7, R = .39;
  turn(g.mat('iron-black'), L<P2[]>(lod,
    [[.17, 0], [.17, .04], [.155, .06], [.13, .1], [.122, .14], [.122, .2], [.112, .24], [.1, .7], [.098, .8], [.112, .82], [.118, .845], [.112, .87], [.09, .9], [.07, .97], [.064, 1.05], [.05, 3.1], [.044, h - .1], [.056, h - .09], [.06, h - .07], [.056, h - .05], [.04, h - .03], [.034, h + .02]],
    [[.17, 0], [.155, .06], [.122, .14], [.1, .74], [.118, .845], [.07, .97], [.05, 3.1], [.044, h - .1], [.06, h - .07], [.034, h + .02]],
    [[.125, 0], [.112, .9], [.05, 1.1], [.04, h]]), L(lod, n, n, 3));
  const neck = (t: number): P3 => { const a = Math.PI * (1 - t * 1.02); return [0, h + .22 + Math.sin(a) * R * 1.02, R + Math.cos(a) * R]; };
  pipe(g, lod === 2 ? [[0, h, 0], [0, h + .5, R * .45], [0, h + .5, R * 1.6], [0, h + .16, R * 2]] : [[0, h, 0], ...path(L(lod, 18, 9, 3), neck)], L<number>(lod, .024, .024, .026), L(lod, 9, 5, 3));
  if (lod < 2) {
    pipe(g, yz([[.03, h - .035], [.07, h - .012], [.12, h], ...spiral(.165, h + .13, .13, .02, -Q, 5.3, L(lod, 24, 11, 5))]), .009, L(lod, 6, 3, 3));
    turn(g, [[.05, 2.6], [.062, 2.62], [.062, 2.65], [.05, 2.67]], n);
  }
  if (lod === 0) { at(g, 0, 0, 0, () => plateOn(g, .101, .3, .66, -.45, .45, 4, .009), Q); turn(gilt(g), [[.1125, .82], [.1195, .845], [.1125, .87]], n); }
  at(g, 0, h + .2, R * 2, () => globe(g, lod, .205, WARM, L(lod, 7, 7.2, 9)));
};

/** Four-sided glazed lantern with a copper top. Stands on the origin. */
const windsor = (g: Geo, lod: Lod, col: RGB, power: number): void => {
  const b = .13, t = .222, h = .43, e = .004;
  for (let k = 0; k < 4; k++) at(g, 0, 0, 0, () => pane(g, [[-b + e, .012, b - e], [b - e, .012, b - e], [t - e, h - .008, t - e], [-t + e, h - .008, t - e]], col, power, L(lod, 6, 3, 1), .5, .36, .1), k * Q);
  if (lod === 2) { copper(g); facet(g, [[t + .03, h], [.088, h + .19], [0, h + .39]], 4); return; }
  const c = L(lod, 5, 4, 3); g.mat('iron-black');
  for (let k = 0; k < 4; k++) at(g, 0, 0, 0, () => {
    rod(g, b, .0, b, t, h, t, .0105, c); g.box(-b, -.006, b - .012, b, .018, b + .009, F.all); g.box(-t, h - .022, t - .014, t, h + .002, t + .008, F.pz | F.ny | F.py);
    if (lod === 0) { g.box(-.0035, .012, b - .006, .0035, .02, b + .004); turn(g, [[.0, h + .028], [.013, h + .038], [.009, h + .055], [.004, h + .08], [0, h + .085]], 6, t + .022, t + .022); }
  }, k * Q);
  g.emit(col, power, 'night').flat(-b + .02, -b + .02, b - .02, b - .02, .002, false);
  copper(g); facet(g, [[t - .004, h - .002], [t + .03, h], [t + .034, h + .016], [t + .022, h + .026], [.16, h + .098], [.1, h + .152], [.088, h + .168], [.088, h + .235], [.114, h + .242], [.116, h + .256], [.075, h + .3], [.03, h + .332], [.022, h + .345]], 4);
  turn(g, [[.012, h + .34], [.024, h + .356], [.026, h + .37], [.014, h + .386], [.006, h + .42], [0, h + .436]], L(lod, 10, 5, 4));
  if (lod === 0) { g.mat('black-rubber'); for (let k = 0; k < 4; k++) at(g, 0, 0, 0, () => { for (let i = -2; i <= 2; i++) g.rect(i * .03 - .008, h + .18, i * .03 + .008, h + .222, .0895); }, k * Q); }
};
/** Victorian cast-iron column with ladder bar and gas lantern. */
const gas = (g: Geo, lod: Lod): void => {
  const n = L(lod, 20, 8, 4), y = 3.24;
  g.mat('iron-black');
  if (lod === 2) { turn(g, [[.2, 0], [.13, .86], [.062, 1.02], [.05, 2.98], [.115, y]], 4); g.box(-.3, 2.86, -.012, .3, 2.884, .012, F.pz | F.nz); at(g, 0, y, 0, () => windsor(g, lod, GAS, 5.4)); return; }
  facet(g, L<P2[]>(lod, [[.2, 0], [.2, .09], [.192, .1], [.172, .13], [.165, .16]], [[.2, 0], [.2, .09], [.165, .15]], []), 8);
  turn(g, L<P2[]>(lod,
    [[.158, .16], [.162, .19], [.152, .22], [.138, .25], [.14, .5], [.13, .68], [.118, .76], [.132, .78], [.14, .8], [.132, .82], [.106, .85], [.092, .9], [.098, .925], [.092, .95], [.072, .98], [.066, 1.02]],
    [[.158, .16], [.138, .25], [.14, .5], [.118, .76], [.14, .8], [.092, .9], [.066, 1.02]], []), n);
  if (lod === 0) { fluted(g, 1.02, 2.62, .066, .05, 12, .15); for (let k = 0; k < 10; k++) at(g, 0, 0, 0, () => pipe(g, [[0, .28, .137], [0, .5, .143], [0, .68, .133], [0, .74, .122]], .008, 5), (k + .5) / 10 * TAU); } else turn(g, [[.064, 1.0], [.049, 2.64]], n);
  turn(g, L<P2[]>(lod,
    [[.05, 2.6], [.064, 2.615], [.066, 2.63], [.054, 2.645], [.05, 2.67], [.058, 2.72], [.082, 2.76], [.086, 2.775], [.07, 2.79], [.046, 2.81], [.042, 2.9], [.042, 2.98], [.056, 3.0], [.058, 3.02], [.04, 3.045], [.022, 3.08], [0, 3.09]],
    [[.05, 2.6], [.066, 2.63], [.05, 2.67], [.086, 2.77], [.042, 2.83], [.042, 2.98], [.058, 3.02], [0, 3.09]], []), n);
  rod(g, -.3, 2.87, 0, .3, 2.87, 0, .0125, L(lod, 8, 4, 3)); for (const s of [-1, 1]) g.sphere(s * .31, 2.87, 0, .023, L(lod, 10, 5, 4));
  for (let k = 0; k < 4; k++) at(g, 0, 0, 0, () => pipe(g, path(L(lod, 8, 3, 2), (t) => [0, 3.0 + .25 * Math.sin(t * Q), .035 + .15 * Math.sin(t * Q * .98) ** .7]), .0115, L(lod, 6, 4, 3)), (k + .5) * Q);
  at(g, 0, y, 0, () => windsor(g, lod, GAS, 5));
};

/** Large round lantern of the West End twin-arm standards. Hangs from the origin. */
const grand = (g: Geo, lod: Lod, col: RGB, power: number): void => {
  const n = L(lod, 18, 9, 4), n0 = g.nv, y0 = g.m[10], bowl: P2[] = L<P2[]>(lod, [[.06, -1.1], [.12, -1.065], [.172, -1.0], [.212, -.9], [.24, -.77], [.25, -.63]], [[.06, -1.1], [.172, -1.0], [.24, -.77], [.25, -.63]], [[0, -1.1], [.23, -.85], [.25, -.6]]);
  turn(g.emit(col, power, 'night'), bowl, n); wash(g, n0, (_x, y) => { const t = (y - y0 + 1.1) / .47; return 1.2 - .5 * t; });
  turn(g.mat('iron-black'), L<P2[]>(lod,
    [[.25, -.65], [.276, -.635], [.28, -.6], [.27, -.565], [.235, -.55], [.225, -.5], [.19, -.43], [.13, -.375], [.1, -.35], [.1, -.27], [.128, -.255], [.128, -.24], [.05, -.165], [.04, -.13], [.052, -.11], [.024, -.07], [.022, 0]],
    [[.25, -.65], [.28, -.62], [.27, -.565], [.225, -.5], [.13, -.375], [.1, -.27], [.128, -.245], [.045, -.16], [.022, -.06], [.022, 0]],
    [[.285, -.61], [0, -.2]]), n);
  if (lod === 2) return;
  turn(g, [[0, -1.21], [.014, -1.19], [.03, -1.165], [.018, -1.14], [.045, -1.122], [.066, -1.1]], L(lod, 12, 6, 4));
  if (lod === 0) for (let k = 0; k < 8; k++) at(g, 0, 0, 0, () => { pipe(g, bowl.map(([r, y]): P3 => [0, y, r + .004]), .0075, 4); }, k / 8 * TAU);
  gilt(g); const m = L(lod, 20, 10, 4);
  for (let k = 0; k < m; k++) at(g, 0, 0, 0, () => { const w = .02 * 20 / m; g.poly([[-w, -.568, .27], [w, -.568, .27], [w * .55, -.535, .276], [0, -.512, .28], [-w * .55, -.535, .276]]); if (lod === 0) g.poly([[w, -.568, .27], [-w, -.568, .27], [0, -.512, .28]]); }, k / m * TAU);
  if (lod === 0) turn(g, [[.281, -.612], [.2835, -.602], [.281, -.592]], n);
};
/** Tall standard with two grand lanterns, one over the road and one over the footway. */
const twin = (g: Geo, lod: Lod): void => {
  const n = L(lod, 18, 8, 4), Y = 6.42, X = .95;
  g.mat('iron-black');
  if (lod === 2) { facet(g, [[.29, 0], [.205, 1.3], [.092, 1.4], [.07, 6.95]], 4); g.box(-.02, 6.38, -X, .02, 6.44, X, F.px | F.nx); }
  else {
    facet(g, L<P2[]>(lod, [[.31, 0], [.31, .16], [.295, .18], [.27, .21], [.26, .25]], [[.31, 0], [.31, .17], [.26, .25]], []), 4);
    facet(g, L<P2[]>(lod, [[.235, .25], [.235, .3], [.215, .34], [.205, .38], [.19, 1.08], [.205, 1.11], [.222, 1.13], [.222, 1.18], [.19, 1.21], [.16, 1.25]], [[.235, .25], [.205, .37], [.19, 1.08], [.222, 1.15], [.16, 1.25]], []), 8);
    turn(g, L<P2[]>(lod, [[.15, 1.24], [.165, 1.28], [.168, 1.31], [.15, 1.34], [.13, 1.38], [.142, 1.42], [.15, 1.5], [.14, 1.58], [.118, 1.64], [.124, 1.66], [.112, 1.7]], [[.15, 1.24], [.168, 1.31], [.13, 1.38], [.15, 1.5], [.112, 1.7]], []), n);
    if (lod === 0) fluted(g, 1.7, 5.5, .108, .074, 14, .14); else turn(g, [[.106, 1.68], [.072, 5.52]], n);
    turn(g, L<P2[]>(lod, [[.095, 3.0], [.112, 3.02], [.118, 3.05], [.112, 3.08], [.095, 3.1]], [[.095, 3.0], [.118, 3.05], [.095, 3.1]], []), n);
    turn(g, L<P2[]>(lod, [[.074, 5.48], [.09, 5.5], [.094, 5.53], [.08, 5.56], [.078, 5.6], [.1, 5.7], [.128, 5.77], [.132, 5.8], [.1, 5.83], [.07, 5.87], [.062, 6.3], [.08, 6.33], [.084, 6.4], [.08, 6.47], [.06, 6.5], [.05, 6.62], [.07, 6.68], [.058, 6.76], [.03, 6.82], [.022, 6.9]], [[.074, 5.48], [.094, 5.53], [.078, 5.6], [.132, 5.79], [.065, 5.87], [.062, 6.3], [.084, 6.4], [.055, 6.52], [.07, 6.68], [.022, 6.9]], []), n);
    turn(gilt(g), [[.02, 6.89], [.042, 6.93], [.046, 6.97], [.026, 7.02], [.01, 7.12], [0, 7.15]], L(lod, 12, 6, 4));
    if (lod === 0) { turn(g, [[.1335, 5.785], [.1355, 5.8], [.1335, 5.812]], n); turn(g, [[.119, 3.035], [.1215, 3.05], [.119, 3.065]], n); turn(g, [[.224, 1.145], [.2265, 1.155], [.224, 1.165]], 8); }
    g.mat('iron-black');
    if (lod === 0) at(g, 0, 0, 0, () => { g.bevel(-.09, .44, .19, .09, .98, .212, .008); g.bevel(-.065, .5, .2, .065, .92, .219, .01); }, Q);
  }
  for (const s of [0, 1]) at(g, 0, 0, 0, () => {
    if (lod < 2) { g.mat('iron-black');
      pipe(g, path(L(lod, 14, 8, 3), (t) => [0, 6.0 + .46 * Math.sin(t * Q) ** .9, .05 + .9 * (1 - Math.cos(t * Q))]), .026, L(lod, 8, 5, 3));
      pipe(g, yz([[.09, 5.9], [.17, 5.93], [.27, 5.95], ...spiral(.4, 6.145, .19, .03, -Q, 5.2, L(lod, 22, 11, 5))]), .013, L(lod, 5, 3, 3));
      pipe(g, yz(spiral(.76, 6.565, .13, .022, -1.6, 4.6, L(lod, 18, 9, 5))), .011, L(lod, 5, 3, 3));
      if (lod === 0) g.sphere(0, Y + .04, X, .04, 10);
    }
    at(g, 0, Y, X, () => grand(g, lod, WARM, L(lod, 9, 9.2, 10.2)));
  }, s * Math.PI);
};
/** Riverside standard: fluted shaft and one big opal globe with a gilt crown. */
const river = (g: Geo, lod: Lod): void => {
  const n = L(lod, 22, 9, 4), c = 4.28, r = .255;
  g.mat('iron-black');
  if (lod === 2) { facet(g, [[.27, 0], [.24, .3], [.15, 1.2], [.075, 1.35], [.07, 4.05]], 4); }
  else {
    facet(g, L<P2[]>(lod, [[.29, 0], [.29, .14], [.27, .17], [.25, .2], [.24, .24]], [[.29, 0], [.29, .14], [.24, .22]], []), 4);
    turn(g, L<P2[]>(lod,
      [[.225, .24], [.235, .27], [.225, .31], [.2, .34], [.19, .4], [.2, .48], [.215, .6], [.21, .74], [.18, .88], [.15, .97], [.14, 1.02], [.158, 1.04], [.164, 1.07], [.158, 1.1], [.13, 1.13], [.115, 1.2], [.11, 1.27]],
      [[.225, .24], [.225, .31], [.19, .4], [.215, .6], [.18, .88], [.14, 1.02], [.164, 1.07], [.11, 1.27]], []), n);
    if (lod === 0) { for (let k = 0; k < 12; k++) at(g, 0, 0, 0, () => pipe(g, [[0, .42, .192], [0, .5, .206], [0, .62, .218], [0, .76, .21], [0, .9, .178], [0, .98, .15]], .013, 5), k / 12 * TAU); fluted(g, 1.27, 3.42, .1, .066, 12, .15); } else turn(g, [[.1, 1.25], [.064, 3.44]], n);
    turn(g, L<P2[]>(lod, [[.082, 2.24], [.104, 2.26], [.112, 2.3], [.104, 2.34], [.082, 2.36]], [[.082, 2.24], [.112, 2.3], [.082, 2.36]], []), n);
    turn(g, L<P2[]>(lod, [[.066, 3.4], [.084, 3.42], [.088, 3.45], [.074, 3.48], [.07, 3.52], [.08, 3.62], [.115, 3.7], [.13, 3.73], [.13, 3.76], [.1, 3.79], [.075, 3.83], [.07, 3.9], [.1, 3.95], [.145, 3.99], [.155, 4.02], [.15, 4.05], [.11, 4.06]], [[.066, 3.4], [.088, 3.45], [.07, 3.52], [.13, 3.74], [.072, 3.84], [.155, 4.02], [.11, 4.06]], []), n);
  }
  const m = L(lod, 14, 7, 3), n0 = g.nv, p: P2[] = []; for (let i = 0; i <= m; i++) { const a = .42 + (i / m) * (Math.PI - .42); p.push([i === m ? 0 : Math.sin(a) * r, c - Math.cos(a) * r]); }
  turn(g.emit(WARM, L(lod, 7, 7.1, 8), 'night'), p, L(lod, 26, 11, 5)); wash(g, n0, (_x, y) => 1 - .14 * (y - c) / r);
  if (lod === 2) return;
  g.mat('iron-black'); if (lod === 0) for (let k = 0; k < 4; k++) at(g, 0, 0, 0, () => pipe(g, path(12, (t) => { const a = .5 + t * 2.45; return [0, c - Math.cos(a) * (r + .006), Math.sin(a) * (r + .006)]; }), .0065, 4), (k + .5) * Q);
  turn(gilt(g), L<P2[]>(lod, [[.07, c + r - .02], [.076, c + r - .01], [.076, c + r + .025], [.07, c + r + .032], [.03, c + r + .04], [.02, c + r + .06], [.032, c + r + .085], [.02, c + r + .11], [0, c + r + .118]], [[.074, c + r - .02], [.074, c + r + .03], [.024, c + r + .05], [.03, c + r + .085], [0, c + r + .118]], []), L(lod, 14, 7, 4));
  if (lod === 0) for (let k = 0; k < 8; k++) at(g, 0, 0, 0, () => { const y = c + r + .022; pipe(g, [[0, y, .074], [0, y + .024, .08], [0, y + .036, .078]], .0045, 5); g.sphere(0, y + .044, .077, .0095, 7); }, k / 8 * TAU);
};

/** Wall bracket with the glazed lantern: Soho after dark. Origin on the wall, level with the light. */
const wallOld = (g: Geo, lod: Lod): void => at(g, 0, .5, 0, () => {
  const X = .92, n = L(lod, 8, 5, 3); g.mat('iron-black');
  if (lod === 2) { g.box(-.05, -.32, 0, .05, .2, .03, F.all & ~F.nz); pipe(g, yz([[.02, -.2], [.3, .2], [X, .28]]), .02, 3); at(g, 0, -.63, X, () => windsor(g, lod, WARM, 7.5)); return; }
  g.bevel(-.055, -.36, 0, .055, .2, .018, .006); if (lod === 0) for (const y of [-.31, .15]) for (const x of [-.032, .032]) disc6(g, x, y, .018);
  pipe(g, path(L(lod, 16, 7, 3), (t) => [0, -.26 + .56 * Math.sin(t * Q), .02 + (X - .02) * (1 - Math.cos(t * Q))]), .019, n);
  pipe(g, yz([[.012, -.31], [.1, -.2], [.2, -.168], ...spiral(.34, .015, .178, .028, -Q, 5.2, L(lod, 24, 11, 5))]), .0095, L(lod, 6, 3, 3));
  pipe(g, yz(spiral(.7, .4, .105, .02, -1.55, 4.6, L(lod, 18, 9, 5))), .008, L(lod, 6, 3, 3));
  pipe(g, yz([[.012, .15], [.14, .2], [.3, .232], [.52, .244]]), .0095, L(lod, 6, 3, 3));
  rod(g, 0, .3, X, 0, .215, X, .014, n); if (lod === 0) g.sphere(0, .3, X, .026, 10);
  at(g, 0, -.63, X, () => windsor(g, lod, WARM, 7));
});
/** Small round bolt head towards +z. */
const disc6 = (g: Geo, x: number, y: number, z: number): void => at(g, x, y, z, () => turn(g, [[.009, 0], [.008, .005], [0, .006]], 6), 0, Q);
/** Plain modern wall arm with the flat LED lantern, a stay and its cable. */
const wallNew = (g: Geo, lod: Lod): void => {
  const X = .72; g.mat('iron-black');
  if (lod === 2) { g.box(-.05, -.16, 0, .05, .16, .02, F.all & ~F.nz); g.box(-.02, .05, .02, .02, .09, X, F.all & ~(F.nz | F.pz)); at(g, 0, .07, X, () => led(g, lod, .5, .24, LED, 34), 0, -.03); return; }
  g.bevel(-.06, -.17, 0, .06, .17, .012, .004); if (lod === 0) for (const y of [-.135, .135]) for (const x of [-.036, .036]) disc6(g, x, y, .012);
  g.bevel(-.02, .05, .01, .02, .09, X, .005, true); rod(g, 0, -.12, .014, 0, .055, .34, .011, L(lod, 7, 4, 3));
  if (lod === 0) { pipe(g.mat('black-rubber'), [[.03, -.9, .012], [.03, -.3, .012], [.032, -.22, .02], [.03, -.05, .03], [.012, .03, .05], [.0, .045, .12]], .006, 5); g.mat('grey-plastic').bevel(.0, -1.02, 0, .075, -.9, .05, .006, true); }
  at(g, 0, .07, X, () => led(g, lod, .5, .24, LED, 34), 0, -.03);
};

export const LAMPS: PropLib = {
  lamp: { variants: 4, far: [18, 60, 420], build: (g, lod, v) => { if (v === 0) modern(g, lod, 6, .42, .072); else if (v === 1) modern(g, lod, 8, 1.05, .084); else if (v === 2) bracket(g, lod); else swan(g, lod); settle(g); } },
  'lamp-ornate': { variants: 3, far: [18, 60, 420], build: (g, lod, v) => { if (v === 0) gas(g, lod); else if (v === 1) twin(g, lod); else river(g, lod); settle(g); } },
  'lamp-wall': { variants: 2, far: [18, 55, 360], build: (g, lod, v) => { if (v === 0) wallOld(g, lod); else wallNew(g, lod); settle(g, 0); } },
};
