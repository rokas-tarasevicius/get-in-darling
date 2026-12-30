import { F, type Geo } from '../kit/geo';
import type { PropLib } from '../kit/prop';
import { at, border, cap, rod, soften, turn, disc, facing, hood, inset, L, lens, loft, plateOn, post, Q, rr, settle, type Lod, type P2 } from './furniture-a-util';

/** Left-pointing arrow and the two walking figures, in a unit box (x -0.5 to 0.5, y 0 to 1). */
const ARROW: P2[] = [[-.5, .5], [-.12, .93], [.06, .93], [-.17, .62], [.5, .62], [.5, .38], [-.17, .38], [.06, .07], [-.12, .07]];
const STAND: P2[] = [[-.17, .74], [-.17, .42], [-.115, .4], [-.105, 0], [-.014, 0], [-.01, .38], [.01, .38], [.014, 0], [.105, 0], [.115, .4], [.17, .42], [.17, .74], [.12, .79], [-.12, .79]];
const WALK: P2[] = [[-.09, .79], [-.14, .7], [-.27, .56], [-.22, .49], [-.08, .61], [-.09, .45], [-.15, .25], [-.28, .05], [-.19, 0], [-.05, .2], [.01, .35], [.07, .22], [.17, 0], [.27, .03], [.16, .26], [.1, .46], [.1, .62], [.17, .5], [.24, .54], [.13, .74], [.08, .79]];
/** Figure as a lit cut-out, `h` tall, standing on y. */
const figure = (g: Geo, lod: Lod, n: 4 | 5, x: number, y: number, z: number, h: number): void => {
  const o = n === 4 ? STAND : WALK, c = n === 4 ? 0 : -.02; lens(g, n);
  if (lod === 2) { g.rect(x - h * .13, y, x + h * .13, y + h * .96, z); return; }
  g.prism(o.map(([a, b]): P2 => [x + a * h, y + b * h]), z, z, false, false);
  disc(g, x + c * h, y + .895 * h, z, .088 * h, L(lod, 12, 7, 4));
};

/** Black three-aspect head. Origin: the amber lens, front of the backing board at z = 0. `arrow` adds a left filter. `back`, far level only: 0 nothing, 1 plate, 2 plate and housing. */
const head = (g: Geo, lod: Lod, arrow = false, back = 2): void => {
  const S = .305, W = .31, H = .62, k = L(lod, 4, 2, 0), r = .07;
  if (lod === 2) { // white board, black box as deep as the hoods, lenses on its face
    const z = .09; g.mat('white-plastic', { tint: [.62, .62, .6] }).rect(-W, -H, W, H, 0); if (arrow) g.rect(-W - .29, -H, -W, -.11, 0);
    g.mat('black-plastic').box(-W + .045, -H + .045, 0, W - .045, H - .045, z, F.all & ~(F.nz | F.ny)); if (arrow) g.box(-W - .245, -H + .045, 0, -W + .045, -.155, z, F.pz | F.py | F.nx);
    if (back) { at(g, 0, 0, -.014, () => { g.rect(-W, -H, W, H, 0); if (arrow) g.rect(W, -H, W + .29, -.11, 0); }, Math.PI); if (back > 1) g.box(-.14, -.45, -.19, .14, .45, -.016, F.nz | F.px | F.nx | F.py); }
    for (const [y, n] of [[S, 0], [0, 1], [-S, 2]]) lens(g, n).rect(-.088, y - .088, .088, y + .088, z + .004); if (arrow) lens(g, 3).poly([[-S + .05, -S - .035, z + .004], [-S + .05, -S + .035, z + .004], [-S - .085, -S, z + .004]]); return;
  }
  const o: P2[] = arrow ? soften([[W, -H], [W, H], [-W, H], [-W, -.11], [-W - .29, -.11], [-W - .29, -H]], .06, k) : rr(W * 2, H * 2, r, k), i = inset(o, .045);
  g.mat('black-plastic');
  if (arrow) { g.prism(i, 0, 0, false, false); g.prism(o, -.014, -.014, true, false); } else { cap(g, i, 0); cap(g, o, -.014, false); }
  if (lod < 2) loft(g, o, -.014, o, 0);
  g.mat('white-plastic', { tint: [.62, .62, .6] }); border(g, o, i, 0);
  const at3 = [[0, S, 0], [0, 0, 1], [0, -S, 2]].concat(arrow ? [[-S - .005, -S, 3]] : []);
  g.mat('black-plastic');
  for (const [x, y, n] of at3) {
    if (lod === 0) { g.mat('black-plastic').bevel(x - .147, y - .149, -.19, x + .147, y + .149, -.014, .018, true); g.bevel(x - .14, y - .142, 0, x + .14, y + .142, .03, .012, true); }
    if (lod === 1) { g.mat('black-plastic').box(x - .147, y - .149, -.19, x + .147, y + .149, -.014, F.all & ~F.pz); g.box(x - .14, y - .142, 0, x + .14, y + .142, .03, F.all & ~F.nz); }
    if (lod === 0) { g.mat('black-plastic'); facing(g, x, y, .03, () => turn(g, [[.116, 0], [.116, .012], [.101, .014], [.1, .004]], 24)); }
    if (n === 3) { g.mat('black-rubber'); disc(g, x, y, .036, .1, L(lod, 20, 10, 6), lod ? 0 : .012); lens(g, 3).prism(ARROW.map(([a, b]): P2 => [x + a * .155, y + (b - .5) * .155]), .05, .05, false, false); }
    else { lens(g, n); disc(g, x, y, .034, .1, L(lod, 24, 12, 6), lod ? 0 : .016); }
    g.mat('black-plastic'); hood(g, x, y, .032, .114, .2, L(lod, 16, 7, 5), L(lod, .004, .0004, .0004));
  }
};
/** Head clamped to a pole of radius r at the origin, middle lens at height y. */
const mount = (g: Geo, lod: Lod, y: number, r: number, face = 0, arrow = false, back = 2, gap = .235): void => at(g, 0, 0, 0, () => {
  at(g, 0, y, r + gap, () => head(g, lod, arrow, back));
  if (lod < 2) { g.mat('black-plastic'); for (const s of [-.4, .4]) { g.box(-.03, y + s - .02, r - .005, .03, y + s + .02, r + gap - .18, F.all & ~(F.nz | F.pz)); turn(g, [[r, y + s - .028], [r + .006, y + s - .028], [r + .006, y + s + .028], [r, y + s + .028]], L(lod, 14, 7, 4)); } }
}, face);

/** Push-button unit on the face of a pole: origin on the pole's surface, facing +z. */
export const button = (g: Geo, lod: Lod): void => {
  if (lod === 2) { g.mat('black-plastic').box(-.065, -.15, 0, .065, .15, .09, F.all & ~(F.nz | F.ny)); g.mat('white-plastic', { tint: [.55, .58, .62] }).rect(-.05, .0, .05, .12, .094); return; }
  g.mat('black-plastic').bevel(-.066, -.155, 0, .066, .155, .085, .012, true); g.bevel(-.03, -.1, -.03, .03, .1, .002, .004, true);
  g.mat('white-plastic', { tint: [.5, .56, .64] }).rect(-.052, .0, .052, .138, .0858);
  if (lod === 0) {
    g.mat('black-plastic', { tint: [.02, .05, .16] }).rect(-.052, .098, .052, .138, .0866);
    g.emit([1, .03, .02], 1.2).rect(-.04, .012, -.012, .04, .0868); g.emit([.03, 1, .4], .25).rect(.012, .012, .04, .04, .0868);
    g.mat('black-plastic'); for (const y of [.086, .074, .062, .05]) g.rect(-.04, y - .003, .02 + y * .2, y + .003, .0864);
    facing(g, 0, -.075, .083, () => { turn(g.mat('steel'), [[.044, 0], [.042, .008], [.036, .01], [.034, .006]], 20); turn(g.mat('steel'), [[.03, .004], [.028, .012], [.018, .017], [0, .019]], 18); });
    g.emit([1, .06, .02], 3); facing(g, 0, -.075, .083, () => turn(g, [[.034, .006], [.03, .0062]], 20));
    turn(g.mat('steel'), [[0, -.176], [.014, -.172], [.016, -.155]], 10, 0, .045);
  } else { g.mat('steel'); disc(g, 0, -.075, .086, .042, 8, .012); }
};
/** Small grey vehicle detector on a stub arm at the top of a pole. */
const detector = (g: Geo, lod: Lod, h: number, r: number): void => {
  if (lod === 2) return;
  rod(g.mat('grey-plastic'), 0, h - .07, 0, 0, h + .05, r + .07, .009, L(lod, 6, 3, 3));
  at(g, 0, h + .07, r + .09, () => { g.mat('grey-plastic').bevel(-.045, -.04, -.06, .045, .045, .06, .008, true); g.mat('black-plastic').rect(-.034, -.03, .034, .034, .0608); }, 0, .3);
};

const signal = (g: Geo, lod: Lod, v: number): void => {
  const r = .057, h = [3.62, 3.62, 5.35][v], y = 2.92;
  if (lod === 2 && v === 2) turn(g.mat('iron-black'), [[r, 0], [r, h]], 3); else post(g, lod, h, r, v === 1 ? 'iron-grey' : 'iron-black');
  if (lod < 2) { turn(g.mat(v === 1 ? 'iron-grey' : 'iron-black'), [[r, .44], [r + .004, .445], [r + .004, .86], [r, .865]], L(lod, 14, 7, 4)); if (lod === 0) { at(g, 0, .78, 0, () => { g.mat('steel'); facing(g, 0, 0, r + .004, () => turn(g, [[.011, 0], [.008, .004], [0, .005]], 3)); }, Q); g.mat('white-plastic', { tint: [.6, .5, .1] }); plateOn(g, r, 1.72, 1.79, -.5, .5, 3, .0012); } }
  mount(g, lod, y, r, 0, v === 1, v < 2 ? 2 : 0);
  if (v === 0 && lod < 2) at(g, 0, 1.08, 0, () => at(g, 0, 0, r + .028, () => button(g, lod)), -Q);
  if (v === 2) { mount(g, lod, 4.6, r, 0, false, 1); mount(g, lod, y, r, Math.PI, false, 1); if (lod < 2) at(g, 0, 1.08, 0, () => at(g, 0, 0, r + .028, () => button(g, lod)), Q); }
  detector(g, lod, h, r);
};

/** Nearside unit: red and green figures over a push button, tilted towards whoever is waiting. */
const nearside = (g: Geo, lod: Lod): void => {
  const r = .057; post(g, lod, 2.35, r, 'iron-black');
  at(g, 0, 1.42, r + .02, () => {
    if (lod === 2) { g.mat('black-plastic').box(-.09, -.29, 0, .09, .29, .13, F.all & ~(F.nz | F.ny)); g.mat('white-plastic', { tint: [.7, .42, .02] }).rect(-.075, -.27, .075, -.05, .134); }
    else {
      g.mat('black-plastic').bevel(-.092, -.3, 0, .092, .3, .12, .014, true); g.bevel(-.035, -.2, -.05, .035, .2, .002, .004, true);
      g.mat('white-plastic', { tint: [.74, .45, .02] }).bevel(-.078, -.285, .11, .078, -.045, .126, .006, true);
      g.mat('black-rubber').rect(-.068, -.03, .068, .275, .1212);
      if (lod === 0) for (const [y0, y1] of [[.125, .13], [-.03, -.024], [.272, .278]]) g.mat('black-plastic').box(-.074, y0, .12, .074, y1, .134, F.all & ~F.nz);
      g.mat('black-plastic'); g.box(-.092, .28, .1, .092, .296, .19, F.all & ~F.nz); for (const s of [-1, 1]) g.box(s * .092 - .004, .1, .1, s * .092 + .004, .29, .165, F.all & ~F.nz);
      g.mat('white-plastic', { tint: [.5, .56, .64] }).rect(-.062, -.135, .062, -.058, .1266);
      facing(g, 0, -.205, .126, () => { turn(g.mat('steel'), [[.05, 0], [.048, .009], [.04, .011], [.038, .006]], L(lod, 20, 8, 4)); turn(g.mat('steel'), [[.034, .004], [.03, .014], [.018, .02], [0, .022]], L(lod, 18, 8, 4)); });
      if (lod === 0) { g.emit([1, .06, .02], 3); facing(g, 0, -.205, .126, () => turn(g, [[.038, .006], [.034, .0062]], 20)); g.mat('black-plastic', { tint: [.02, .05, .16] }).rect(-.062, -.08, .062, -.058, .1272); }
    }
    const z = lod === 2 ? .134 : .1235; figure(g, lod, 4, 0, .143, z, .118); figure(g, lod, 5, 0, -.012, z, .118);
  }, 0, 0);
};
/** Far-side figures high on the pole, with the countdown box London uses, and a push button. */
const farside = (g: Geo, lod: Lod): void => {
  const r = .057, z = r + .03, y = 2.52; post(g, lod, 3.05, r, 'iron-black');
  at(g, 0, y, z, () => {
    g.mat('black-plastic');
    if (lod === 2) { g.box(-.16, -.32, 0, .16, .32, .16, F.all & ~F.nz); g.box(.17, -.13, .02, .43, .16, .15, F.all & ~F.nz); }
    else {
      for (const s of [-1, 1]) { g.bevel(-.16, s * .16 - .157, 0, .16, s * .16 + .157, .16, .014, true); g.mat('black-rubber').rect(-.115, s * .16 - .115, .115, s * .16 + .115, .1605); g.mat('black-plastic');
        g.box(-.13, s * .16 + .118, .155, .13, s * .16 + .128, .3, F.all & ~F.nz); for (const x of [-.13, .122]) g.poly([[x, s * .16 - .11, .155], [x, s * .16 - .05, .2], [x, s * .16 + .12, .3], [x, s * .16 + .12, .155]].map((p) => p as [number, number, number])); for (const x of [-.122, .13]) g.poly(([[x, s * .16 - .11, .155], [x, s * .16 + .12, .155], [x, s * .16 + .12, .3], [x, s * .16 - .05, .2]]) as [number, number, number][]); }
      g.bevel(.175, -.13, .02, .43, .16, .15, .012, true); g.mat('black-rubber').rect(.2, -.1, .405, .13, .1505); g.mat('black-plastic').box(.18, .152, .14, .425, .162, .26, F.all & ~F.nz); g.box(.1, -.03, .03, .2, .03, .09, F.all);
      for (const s of [-.26, .26]) { g.box(-.025, s - .02, -.035, .025, s + .02, 0, F.all & ~F.pz); turn(g, [[r, s - .026], [r + .005, s - .026], [r + .005, s + .026], [r, s + .026]], L(lod, 14, 7, 4), 0, -z); }
    }
    const f = lod === 2 ? .164 : .164; figure(g, lod, 4, 0, .16 - .1, f, .2); figure(g, lod, 5, 0, -.16 - .1, f, .2);
  });
  at(g, 0, 1.08, 0, () => at(g, 0, 0, r + .028, () => button(g, lod)), Math.PI);
};

/** Belisha beacon: striped pole, amber globe. */
const beacon = (g: Geo, lod: Lod): void => {
  const n = L(lod, 18, 8, 3), r = .038, b = .3, c = 2.4 + .185;
  if (lod === 2) { // one white pole with black sleeves, a five-sided globe
    g.mat('white-plastic', { tint: [.66, .66, .63], dirt: .5 }); turn(g, [[.038, 0], [.038, 2.45]], 3); g.mat('black-plastic'); for (let i = 0; i < 8; i += 2) turn(g, [[.047, i * b], [.047, (i + 1) * b]], 3);
    g.emit([1.12, .47, .045], 16, 'belisha'); turn(g, [[.085, c - .13], [.153, c], [.09, c + .125], [0, c + .15]], 5); return;
  }
  for (let i = 0; i < 8; i++) { if (i % 2) g.mat('white-plastic', { tint: [.66, .66, .63], dirt: .5 }); else g.mat('black-plastic'); turn(g, [[r, i * b], [r, (i + 1) * b]], n); }
  if (lod < 2) {
    if (lod === 0) turn(g.mat('concrete', { tint: [.5, .5, .5] }), [[.115, 0], [.095, .007], [r, .012]], 12);
    turn(g.mat('black-plastic'), [[r, 2.395], [.046, 2.4], [.046, 2.425], [.07, 2.436], [.074, 2.446], [.06, 2.452]], n);
  }
  g.emit([1, .42, .04], 16, 'belisha'); const m = L(lod, 12, 7, 2), p: P2[] = []; for (let i = 0; i <= m; i++) { const a = .4 + (i / m) * (Math.PI - .4); p.push([i === m ? 0 : Math.sin(a) * .15, c - Math.cos(a) * .15]); }
  turn(g, p, L(lod, 24, 12, 4)); if (lod === 0) { turn(g.mat('black-plastic'), [[.02, c + .147], [.018, c + .158], [0, c + .16]], 10); }
};

export const SIGNALS: PropLib = {
  signal: { variants: 3, far: [16, 55, 380], build: (g, lod, v) => { signal(g, lod, v); settle(g); } },
  'signal-ped': { variants: 2, far: [14, 45, 220], build: (g, lod, v) => { if (v === 0) nearside(g, lod); else farside(g, lod); settle(g); } },
  belisha: { variants: 1, far: [16, 50, 380], build: (g, lod) => { beacon(g, lod); settle(g); } },
};
