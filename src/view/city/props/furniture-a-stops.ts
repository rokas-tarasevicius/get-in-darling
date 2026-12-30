import { F, type Geo } from '../kit/geo';
import { K, ON, type OnClass, type RGB } from '../kit/mats';
import { pr, prAspect } from '../kit/print';
import type { PropLib } from '../kit/prop';
import { at, cap, disc, pipe, rod, turn, facet, facing, fit, fluted, L, loft, path, plate, plateOn, post, Q, rr, settle, spiral, TAU, yz, type Lod, type P2, type P3 } from './furniture-a-util';

// ---- bus stops -------------------------------------------------------------
/** Bus stop: post with the flag to one side and the timetable case below. */
const stop = (g: Geo, lod: Lod): void => {
  const r = .045, h = 3.15, [w, k] = fit('busstop-flag', .52, .78), [pw, ph] = fit('busstop-panel', .46, .74), fx = r + .02 + w / 2, y = h - .06 - k / 2;
  post(g, lod, h, r, 'iron-grey');
  plate(g, lod, 'busstop-flag', y, w, k, { x: fx, z: .012, both: true, back: 'iron-grey', glow: .22, corner: .03 });
  if (lod < 2) { g.mat('steel-galv'); for (const s of [-.36, .36]) { g.box(r * .6, y + s * k - .02, -.01, r + .06, y + s * k + .02, .01, F.all & ~F.nx); turn(g, [[r, y + s * k - .024], [r + .005, y + s * k - .024], [r + .005, y + s * k + .024], [r, y + s * k + .024]], L(lod, 14, 7, 4)); } }
  // Timetable case: frame, sheet behind plastic
  at(g, 0, 1.46, r, () => {
    if (lod === 2) { g.mat('iron-grey').box(-pw / 2 - .03, -ph / 2 - .03, 0, pw / 2 + .03, ph / 2 + .03, .04, F.all & ~F.ny); g.print(pr('busstop-panel'), -pw / 2, -ph / 2, pw / 2, ph / 2, .045, .05, 'night'); return; }
    g.mat('iron-grey'); const o = rr(pw + .06, ph + .06, .02, L(lod, 3, 1, 0)), i = rr(pw + .012, ph + .012, .006, L(lod, 3, 1, 0)); cap(g, o, 0, false); loft(g, o, 0, o, .044); loft(g, o, .044, i, .052); loft(g, i.slice().reverse(), .04, i.slice().reverse(), .052); g.box(-pw / 2 - .006, -ph / 2 - .006, 0, pw / 2 + .006, ph / 2 + .006, .04, F.pz);
    g.print(pr('busstop-panel'), -pw / 2, -ph / 2, pw / 2, ph / 2, .0425, .05, 'night');
    if (lod === 0) { g.mat('steel'); for (const s of [-1, 1]) at(g, s * (pw / 2 + .018), 0, .05, () => turn(g, [[.006, 0], [.005, .003], [0, .004]], 6), 0, Q); }
  });
  if (lod === 0) { g.mat('white-plastic', { tint: [.5, .49, .44], dirt: .6 }); plateOn(g, r, .82, .9, 2, 2.9, 3, .001); }
};

/** Clear glass is drawn by what gives it away: its green edges, clamps and the rows of white marks on it. In the x-y plane at z = 0. */
const clear = (g: Geo, lod: Lod, x0: number, x1: number, y0: number, y1: number): void => {
  const e = .006; if (lod === 2) { g.layer('plain', { tint: [.22, .24, .23], rough: .6, dirt: .4 }).rect(x0, y0 + .7, x1, y0 + 1.24, 0); return; }
  g.layer('plain', { tint: [.09, .2, .16], rough: .12, dirt: .3 });
  g.box(x0, y1 - e, -.005, x1, y1, .005, F.py | F.pz | F.nz); g.box(x0, y0, -.005, x1, y0 + e, .005, F.pz | F.nz);
  if (lod < 2) { g.box(x0, y0, -.005, x0 + e, y1, .005, F.nx | F.pz | F.nz); g.box(x1 - e, y0, -.005, x1, y1, .005, F.px | F.pz | F.nz); }
  g.layer('plain', { tint: [.5, .53, .52], rough: .6, dirt: .4 }); const n = Math.max(3, Math.round((x1 - x0) / .115)), d = (x1 - x0) / n;
  for (const y of [y0 + .72, y0 + 1.22]) for (let i = 0; i < n; i++) { const c = x0 + (i + .5) * d; if (lod === 0) for (const k of [0, 1]) at(g, c, y - k * .07, 0, () => g.rect(-.0225, -.0225, .0225, .0225, .0054), k ? Math.PI : 0); else g.box(c - .02, y - .05, -.0054, c + .02, y + .02, .0054, F.pz | F.nz); }
};
/** Hand-drawn 5 by 7 dot letters: seven rows, five bits each, in base 32. */
const DOTS: Record<string, string> = { 0: 'ehhhhhe', 1: '4c4444e', 2: 'eh1248v', 3: 'eh161he', 4: '26aiv22', 8: 'ehhehhe', A: 'ehhvhhh', S: 'fgge11u', c: '00eggge', d: '11fhhhf', e: '00ehvge', h: 'gguhhhh', i: '40c444e', l: 'c44444e', m: '00qllll', n: '00uhhhh', o: '00ehhhe', u: '00hhhhf', w: '00hhlla', y: '00hhf1e' };
/** Amber arrivals display, two lines, facing +z. Centre at the origin. */
const arrivals = (g: Geo, lod: Lod): void => {
  const AMBER: RGB = [1, .36, .03], W = .74, H = .19, px = .0066, z = .0455;
  g.mat('black-plastic'); if (lod === 0) g.bevel(-W / 2, -H / 2, 0, W / 2, H / 2, .045, .006, true); else g.box(-W / 2, -H / 2, 0, W / 2, H / 2, .045, lod === 2 ? F.pz : F.all & ~F.nz);
  [['1 22 Aldwych', 'due'], ['2 138 Soho', '4 min']].forEach(([a, b], r) => {
    const y = .07 - r * .08, line = (s: string, x0: number): void => {
      if (lod) { const w = s.length * 6 * px; g.emit([AMBER[0] * .3, AMBER[1] * .3, AMBER[2] * .3], 5).rect(x0, y - 7 * px, x0 + w, y, z); return; }
      g.emit(AMBER, 5); for (let i = 0; i < s.length; i++) { const d = DOTS[s[i]]; if (d) for (let j = 0; j < 7; j++) { const bits = parseInt(d[j], 32); for (let k = 0; k < 5; k++) if (bits & (16 >> k)) { const s0 = k; while (k < 4 && bits & (16 >> (k + 1))) k++; g.rect(x0 + (i * 6 + s0) * px, y - (j + .86) * px, x0 + (i * 6 + k + .86) * px, y - j * px, z); } } }
    };
    line(a, -W / 2 + .03); line(b, W / 2 - .03 - b.length * 6 * px);
  });
};
/** Double-sided lit poster case, `w` by `h` of visible poster, in the x-y plane, standing on y = 0. */
const poster = (g: Geo, lod: Lod, a: string, b: string, w: number, h: number, foot: number): void => {
  const m = .07, d = .09, W = w / 2 + m, y0 = foot, y1 = foot + h + m * 2;
  g.mat('iron-black');
  if (lod === 2) g.box(-W, 0, -d, W, y1, d, F.all & ~F.ny);
  else { const o = rr(W * 2, y1 - y0, .035, L(lod, 4, 1, 0), 0, (y0 + y1) / 2), i = rr(w, h, .008, L(lod, 4, 1, 0), 0, (y0 + y1) / 2); loft(g, o, -d + .012, o, d - .012); for (const t of [0, Math.PI]) at(g, 0, 0, 0, () => { loft(g, o, d - .012, i, d); }, t); g.box(-W + .06, 0, -d + .03, W - .06, y0 + .01, d - .03, F.all & ~(F.ny | F.py)); }
  for (const [t, n] of [[0, a], [Math.PI, b]] as const) at(g, 0, 0, 0, () => { g.print(pr(n), -w / 2, y0 + m, w / 2, y0 + m + h, d + (lod === 2 ? .006 : -.004), 1, 'always'); }, t);
};
/** 4 m shelter: glass back and end, perch bench, lit poster end, light strip under the roof. Open side is +z. */
const shelter = (g: Geo, lod: Lod, v: number): void => {
  const X = 2, zb = -.62, zf = .66, H = 2.38, ph = 1.72, pw = Math.min(1.2, ph * prAspect('advert-1')), frame = v ? 'iron-black' : 'iron-grey', n = L(lod, 12, 6, 4);
  // Posts along the back, one at the open front corner
  const posts: P2[] = [[-X + .06, zb], [-.64, zb], [.64, zb], [X - .06, zb], [-X + .06, zf - .5]];
  for (const [x, z] of posts) {
    g.mat(frame); if (v) { if (lod === 0) at(g, x, 0, z, () => g.bevel(-.035, 0, -.035, .035, H, .035, .006)); else g.box(x - .035, 0, z - .035, x + .035, H, z + .035, lod === 2 ? F.pz | F.nz : F.pz | F.nz | F.px | F.nx); } else if (lod === 2) g.box(x - .035, 0, z - .01, x + .035, H, z + .01, F.pz | F.nz); else g.cyl(x, z, 0, H, .038, .038, n, false);
    if (lod === 0) g.mat('steel-galv').bevel(x - .075, 0, z - .075, x + .075, .012, z + .075, .003);
  }
  // Glass: three back bays and the approach end
  if (lod < 2) for (let i = 0; i < 3; i++) at(g, 0, 0, zb, () => clear(g, lod, posts[i][0] + .05, posts[i + 1][0] - .05, .28, 2.14));
  if (lod < 2) at(g, -X + .06, 0, 0, () => clear(g, lod, -(zf - .5) + .05, -zb - .05, .28, 2.14), Q);
  if (lod === 0) { g.mat('steel'); for (let i = 0; i < 3; i++) for (const x of [posts[i][0] + .042, posts[i + 1][0] - .042]) for (const y of [.5, 1.9]) g.bevel(x - .02, y - .025, zb - .014, x + .02, y + .025, zb + .014, .003, true); }
  // Rails tie the bays together
  if (lod < 2) { g.mat(frame); g.box(-X + .06, 2.18, zb - .02, X - .06, 2.23, zb + .02, F.pz | F.nz | F.ny | F.py); }
  // Roof
  const z0 = zb - .1, z1 = zf + .12, W = X + .12;
  if (v === 0) {
    const arc = (t: number): P2 => [z0 + (z1 - z0) * t, H + .03 + .15 * Math.sin(t * Math.PI * .62 + .25)], m = L(lod, 10, 4, 1);
    for (let i = 0; i < m; i++) { const [a, ya] = arc(i / m), [b, yb] = arc((i + 1) / m); g.layer('plain', { tint: [.2, .21, .22], rough: .35, dirt: .7 }); g.poly([[-W, ya + .012, a], [-W, yb + .012, b], [W, yb + .012, b], [W, ya + .012, a]]); g.layer('plain', { tint: [.42, .43, .43], rough: .5, dirt: .3 }); g.poly([[-W, ya, a], [W, ya, a], [W, yb, b], [-W, yb, b]]); }
    g.mat(frame); const [fa, fy] = arc(1), [ba, by] = arc(0); if (lod === 0) { g.bevel(-W - .02, fy - .05, fa - .03, W + .02, fy + .035, fa + .03, .012, true); g.bevel(-W - .02, by - .04, ba - .03, W + .02, by + .04, ba + .03, .012, true); } else { g.box(-W - .02, fy - .05, fa - .03, W + .02, fy + .035, fa + .03, lod === 2 ? F.pz | F.py : F.pz | F.py | F.ny | F.nz); if (lod === 1) g.box(-W - .02, by - .04, ba - .03, W + .02, by + .04, ba + .03, F.pz | F.nz | F.py); }
    if (lod < 2) for (const x of [-W, posts[0][0], -.64, .64, posts[3][0], W]) pipe(g, path(L(lod, 8, 4, 1), (t) => { const [z, y] = arc(t); return [x, y - .014, z]; }), .019, L(lod, 6, 4, 3));
  } else {
    g.mat(frame); if (lod === 0) g.bevel(-W, H, z0, W, H + .11, z1, .014, true); else g.box(-W, H, z0, W, H + .11, z1, F.all & ~F.nx & ~(lod === 2 ? F.px : 0));
    if (lod < 2) { g.mat('gold-leaf', { tint: [.5, .36, .16], rough: .5 }).rect(-W + .06, H + .045, W - .06, H + .052, z1 + .0008); g.layer('gravel', { tint: [.3, .34, .22], dirt: .5 }).flat(-W + .05, z0 + .05, W - .05, z1 - .05, H + .1106); }
  }
  // Light strip under the roof
  g.emit([1, .9, .76], 5, 'night'); const ly = v ? H - .012 : H + .07; g.box(-X + .35, ly, zf - .5, X - .35, ly + .012, zf - .44, lod === 2 ? F.ny | F.pz : F.ny | F.pz | F.nz); if (lod < 2) { g.mat(frame); g.box(-X + .32, ly + .012, zf - .52, X - .32, ly + .06, zf - .42, F.all & ~F.py); }
  // Bench
  if (v === 0) {
    g.mat('red-plastic', { tint: [.36, .015, .015] }); if (lod === 0) for (const x of [-1.22, -.72, -.22, .28]) { g.bevel(x, .58, zb + .14, x + .47, .615, zb + .42, .012, true); g.bevel(x + .02, .66, zb + .09, x + .45, .86, zb + .115, .008, true); } else { g.box(-1.22, .58, zb + .14, .75, .615, zb + .42, F.pz | F.py | (lod === 1 ? F.ny : 0)); g.box(-1.2, .66, zb + .09, .73, .86, zb + .115, lod === 1 ? F.pz | F.nz | F.py : F.pz); }
    if (lod < 2) { g.mat(frame); rod(g, -1.4, .56, zb + .27, .85, .56, zb + .27, .02, L(lod, 8, 4, 3)); for (const x of [-1.05, .55]) { rod(g, x, 0, zb + .27, x, .56, zb + .27, .022, L(lod, 8, 4, 3)); } }
  } else {
    g.layer('wood-paint', { tint: [.16, .09, .05], rough: 1, dirt: .4 }); if (lod === 0) for (let i = 0; i < 4; i++) g.bevel(-1.3, .47, zb + .16 + i * .078, .9, .5, zb + .228 + i * .078, .006, true); else g.box(-1.3, .47, zb + .16, .9, .5, zb + .462, F.pz | F.py | (lod === 1 ? F.ny | F.px | F.nx : 0));
    if (lod < 2) { g.mat(frame); for (const x of [-1.1, -.2, .7]) { g.box(x - .02, 0, zb + .28, x + .02, .47, zb + .34, F.pz | F.nz | F.px | F.nx); g.box(x - .02, .44, zb + .17, x + .02, .47, zb + .45, F.pz | F.nz | F.px | F.nx | F.ny); } }
  }
  // Timetable on the glass
  const [tw, th] = fit('busstop-panel', .5, .8); at(g, .0, 1.5, zb + .02, () => { g.mat(frame).box(-tw / 2 - .025, -th / 2 - .025, -.012, tw / 2 + .025, th / 2 + .025, .012, lod === 2 ? F.pz : F.all); g.print(pr('busstop-panel'), -tw / 2, -th / 2, tw / 2, th / 2, .0165, .12, 'night'); });
  // Arrivals display under the roof, read from both ends
  if (lod < 2) at(g, .95, H - .16, .2, () => { for (const t of [0, Math.PI]) at(g, 0, 0, 0, () => arrivals(g, lod), t); g.mat(frame); for (const x of [-.25, .25]) rod(g, x, .09, 0, x, .22, 0, .009, L(lod, 6, 3, 3)); }, -Q); else at(g, .95, H - .16, .2, () => g.emit([.3, .108, .009], 1.6).rect(-.33, -.06, .33, .07, 0), -Q);
  // Poster end, turned to face the traffic
  at(g, X - .02, 0, .02, () => poster(g, lod, v ? 'advert-3' : 'advert-1', v ? 'advert-4' : 'advert-2', pw, ph, .24), -Q);
  settle(g, .3, .5);
};

// ---- cameras -----------------------------------------------------------------
const YELLOW: RGB = [.86, .5, .015];
/** Box camera on a stout pole: two dark windows, hood, side door. */
const boxCamera = (g: Geo, lod: Lod): void => {
  const n = L(lod, 18, 8, 4), r = .084, h = 2.3; turn(g.mat('iron-grey'), L<P2[]>(lod, [[.17, 0], [.17, .018], [r + .004, .024], [r, .05], [r, .3], [r, h]], [[r, 0], [r, .3], [r, h]], [[r, 0], [r, h]]), n);
  if (lod === 0) { for (let k = 0; k < 4; k++) at(g, 0, 0, 0, () => turn(g, [[.013, .016], [.013, .03], [0, .034]], 6, .13), (k + .5) * Q); g.mat('iron-grey'); at(g, 0, 0, 0, () => plateOn(g, r, .5, .95, -.6, .6, 6, .005), Q); }
  g.mat('iron-grey').box(-.13, h - .02, -.13, .13, h + .02, .13, F.all & ~F.py);
  const W = .23, y0 = h + .02, y1 = h + .62, zb = -.42, zf = .36, paint = (): Geo => g.layer('metal-paint', { tint: YELLOW, rough: .75, dirt: .5 });
  paint(); if (lod === 0) g.bevel(-W, y0, zb, W, y1, zf, .022, true); else g.box(-W, y0, zb, W, y1, zf);
  const z = zf + (lod === 2 ? .006 : .002);
  g.mat('black-rubber').rect(-.18, y0 + .3, .18, y1 - .05, z); g.rect(-.18, y0 + .05, .06, y0 + .25, z);
  if (lod < 2) {
    paint(); g.box(-W - .012, y1 - .012, zf - .1, W + .012, y1 + .012, zf + .14, F.all); for (const s of [-1, 1]) for (const f of [1, -1]) { const x = s * W + f * .004, p: P3[] = [[x, y1 - .012, zf], [x, y1 - .012, zf + .13], [x, y0 + .3, zf]]; g.poly(f > 0 ? p.reverse() : p); }
    g.glass([.03, .034, .04], .06).rect(-.155, y0 + .325, .155, y1 - .075, zf + .006); g.glass([.05, .05, .055], .05); disc(g, -.06, y0 + .15, zf + .006, .075, L(lod, 20, 10, 6), .012);
    g.mat('black-plastic'); facing(g, -.06, y0 + .15, zf + .002, () => turn(g, [[.092, 0], [.09, .014], [.077, .014], [.075, .004]], L(lod, 20, 10, 6)));
    if (lod === 0) { for (const s of [1, -1]) at(g, s * W, 0, 0, () => { g.mat('black-rubber'); for (const [a, b, c, d] of [[-.3, y0 + .06, .22, y0 + .063], [-.3, y1 - .063, .22, y1 - .06], [-.3, y0 + .06, -.297, y1 - .06], [.217, y0 + .06, .22, y1 - .06]] as const) g.rect(a, b, c, d, .0006); g.mat('steel'); at(g, .17, y0 + .3, 0, () => turn(g, [[.016, 0], [.014, .006], [0, .007]], 10), 0, Q); g.layer('plain', { tint: [.7, .7, .66], rough: .3, dirt: .4 }).rect(-.26, y0 + .12, -.06, y0 + .2, .0008); }, s * Q); for (let i = 0; i < 6; i++) g.mat('black-rubber').rect(.1, y0 + .07 + i * .028, .18, y0 + .083 + i * .028, z + .0006); }
  }
};
/** Average-speed camera: a pair of small yellow units on a tall slim column. */
const averageCamera = (g: Geo, lod: Lod): void => {
  const h = 5.6, n = L(lod, 14, 7, 4); turn(g.mat('iron-grey'), L<P2[]>(lod, [[.11, 0], [.11, .014], [.082, .03], [.078, .09], [.078, .3], [.078, 1.3], [.072, 1.36], [.054, 1.46], [.05, 1.55], [.042, h], [.03, h + .01], [0, h + .014]], [[.1, 0], [.078, .09], [.078, 1.32], [.052, 1.48], [.042, h], [0, h + .014]], [[.08, 0], [.076, 1.4], [.046, h], [0, h + .01]]), n);
  if (lod === 0) at(g, 0, 0, 0, () => plateOn(g, .078, .45, .95, -.6, .6, 5, .005), Q);
  g.mat('iron-grey').box(-.02, h - .24, 0, .02, h - .2, .34, F.all & ~F.nz); if (lod < 2) g.box(-.3, h - .245, .28, .3, h - .205, .33, F.all);
  for (const x of [-.22, .22]) at(g, x, h - .1, .3, () => {
    const Y = (): Geo => g.layer('metal-paint', { tint: YELLOW, rough: .75, dirt: .4 }); Y(); if (lod === 0) g.bevel(-.068, -.07, -.2, .068, .07, .2, .012, true); else g.box(-.068, -.07, -.2, .068, .07, .2, lod === 2 ? F.all & ~F.nz : F.all);
    if (lod < 2) { g.box(-.08, .078, -.16, .08, .086, .27, F.all); for (const s of [-1, 1]) g.box(s * .078 - .002, .0, -.1, s * .078 + .002, .08, .26, F.all); }
    g.mat('black-rubber').rect(-.056, -.058, .056, .058, lod === 2 ? .206 : .202); if (lod === 0) { g.glass(); disc(g, 0, .012, .203, .032, 14, .012); g.mat('black-plastic'); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; disc(g, Math.cos(a) * .045, .012 + Math.sin(a) * .038, .203, .005, 5, .002); } }
    if (lod < 2) { rod(g.mat('iron-grey'), 0, -.13, 0, 0, -.07, 0, .016, L(lod, 8, 4, 3)); }
  }, 0, .14);
  if (lod === 0) { pipe(g.mat('black-rubber'), [[.05, h - .3, .02], [.09, h - .32, .14], [.16, h - .25, .26], [.21, h - .17, .24]], .007, 5); g.mat('grey-plastic').bevel(-.1, 2.6, -.16, .1, 2.95, -.05, .01, true); }
};

// ---- flags --------------------------------------------------------------------
type Cell = { p: P2[]; c: RGB };
/** Cut a convex polygon by the line a x + b y = c; both parts. */
const cut = (p: P2[], a: number, b: number, c: number): P2[][] => {
  const lo: P2[] = [], hi: P2[] = []; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length], d = a * q[0] + b * q[1] - c, e = a * r[0] + b * r[1] - c; if (d <= 1e-7) lo.push(q); if (d >= -1e-7) hi.push(q); if ((d < -1e-7 && e > 1e-7) || (d > 1e-7 && e < -1e-7)) { const t = d / (d - e), m: P2 = [q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]; lo.push(m); hi.push(m); } }
  return [lo, hi].filter((s) => { let A = 0; for (let i = 0; i < s.length; i++) { const u = s[i], w = s[(i + 1) % s.length]; A += u[0] * w[1] - u[1] * w[0]; } return Math.abs(A) > 1e-7; });
};
const slice = (ps: P2[][], a: number, b: number, c: number): P2[][] => ps.flatMap((p) => cut(p, a, b, c));
const BLUE: RGB = [.004, .014, .13], CLOTH: RGB = [.66, .65, .62], RED: RGB = [.42, .008, .018];
/** Union pattern as convex pieces: hoist x from 0 to 30, fly y from 0 to 60. */
const union = (strips: number, fly: number): Cell[] => {
  let ps: P2[][] = [[[0, 0], [30, 0], [30, 60], [0, 60]]];
  for (const c of [10, 12, 18, 20]) ps = slice(ps, 1, 0, c); for (const c of [25, 27, 33, 35]) ps = slice(ps, 0, 1, c);
  // Diagonals: x = y / 2 and x = 30 - y / 2, distances measured across the band
  const q = Math.hypot(2, 1); for (const d of [-3, -2, 0, 2, 3]) { ps = slice(ps, 2, -1, d * q); ps = slice(ps, 2, 1, 60 + d * q); }
  for (let i = 1; i < strips; i++) ps = slice(ps, 1, 0, 30 * i / strips); for (let i = 1; i < fly; i++) ps = slice(ps, 0, 1, 60 * i / fly);
  return ps.map((p) => {
    const x = p.reduce((s, r) => s + r[0], 0) / p.length, y = p.reduce((s, r) => s + r[1], 0) / p.length, cx = Math.abs(x - 15), cy = Math.abs(y - 30);
    let c = BLUE; const a = (2 * x - y) / q, b = (2 * x + y - 60) / q; if (Math.abs(a) < 3 || Math.abs(b) < 3) c = CLOTH;
    const right = y > 30; if ((a > -2 && a < 0 && !right) || (a > 0 && a < 2 && right)) c = RED; if ((b > 0 && b < 2 && !right) || (b > -2 && b < 0 && right)) c = RED;
    if (cx < 5 || cy < 5) c = CLOTH; if (cx < 3 || cy < 3) c = RED; return { p, c };
  });
};
/** Plain house flag: dark green with two cream bands. */
const house = (strips: number, fly: number): Cell[] => {
  let ps: P2[][] = [[[0, 0], [30, 0], [30, 45], [0, 45]]]; for (const c of [5, 7.5, 22.5, 25]) ps = slice(ps, 1, 0, c); for (let i = 1; i < strips; i++) ps = slice(ps, 1, 0, 30 * i / strips); for (let i = 1; i < fly; i++) ps = slice(ps, 0, 1, 45 * i / fly);
  return ps.map((p) => { const x = Math.abs(p.reduce((s, r) => s + r[0], 0) / p.length - 15); return { p, c: x > 7.5 && x < 10 ? [.6, .55, .42] : [.008, .05, .036] }; });
};
/** Pole slanting up and out from a wall bracket, the wet cloth hanging in folds from its upper half. */
const flag = (g: Geo, lod: Lod, v: number): void => {
  const len = v ? 2.7 : 3.3, a = v ? .5 : .82, dy = Math.sin(a), dz = Math.cos(a), hoist = v ? 1.15 : 1.25, fly = v ? 45 : 60, S = hoist / 30, s0 = len - .16 - hoist, n = L(lod, 10, 6, 3);
  if (lod < 2) { g.mat('iron-black').bevel(-.07, -.13, 0, .07, .13, .016, .005, true); at(g, 0, 0, 0, () => turn(g, [[.044, .03], [.05, .035], [.05, .05], [.043, .055], [.043, .3], [.05, .305], [.05, .32], [.036, .325]], L(lod, 14, 7, 4)), 0, Q - a); rod(g, 0, -.1, .012, 0, .3 * dy - .04, .3 * dz, .012, L(lod, 6, 3, 3)); }
  pipe(g.mat('iron-white'), [[0, .02 * dy, .02 * dz], [0, len * .6 * dy, len * .6 * dz], [0, len * dy, len * dz]].slice(0, 3).filter((_, i) => lod < 2 || i !== 1) as P3[], .032, n);
  if (lod < 2) { g.mat('gold-leaf'); at(g, 0, len * dy, len * dz, () => turn(g, [[.02, 0], [.03, .01], [.024, .02], [.044, .05], [.05, .075], [.044, .1], [.02, .122], [0, .126]], L(lod, 14, 7, 4)), 0, Q - a); rod(g.mat('white-plastic', { tint: [.5, .5, .47] }), .036, .1 * dy, .1 * dz, .036, (len - .05) * dy, (len - .05) * dz, .003, 3); }
  // Cloth: u along the hoist, w down the fly. Folds deepen away from the pole; the outer corner carries the weight.
  const P = (u: number, w: number): P3 => {
    const s = s0 + u * S, d = w * S, t = w / fly, k = Math.min(1, t * 2.2), gather = 1 - .3 * k, uu = 30 - (30 - u) * gather, ph = u * .72 + (v ? 1 : 0);
    const f = .075 * k * Math.sin(ph) + .035 * k * Math.sin(ph * .5 + 1.7 + t * 1.4) + .02 * Math.sin(t * 3 + u * .1);
    return [f, (s0 + uu * S) * dy + (s - (s0 + uu * S)) * dy * (1 - k) - d * (.985 - .02 * Math.sin(ph)) - .035, (s0 + uu * S) * dz + .012 * k * Math.cos(ph)];
  };
  const cells = v ? house(L(lod, 24, 9, 3), L(lod, 6, 3, 1)) : union(L(lod, 24, 9, 3), L(lod, 8, 4, 2)), N = (u: number, w: number): P3 => { const e = .25, A = P(u - e, w), B = P(u + e, w), C = P(u, Math.max(0, w - e)), D = P(u, w + e), x = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], y = [D[0] - C[0], D[1] - C[1], D[2] - C[2]]; return [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; };
  if (lod === 2) { // too far for the pattern: average colours in a coarse cross
    const fill = (u0: number, u1: number, w0: number, w1: number, c: RGB): void => { g.layer('plain', { tint: c, rough: .8, dirt: .3 }); const q: P3[] = [P(u0, w0), P(u1, w0), P(u1, w1), P(u0, w1)]; g.poly(q); g.poly(q.slice().reverse()); };
    if (v) { fill(0, 6, 0, fly, [.2, .2, .15]); fill(6, 24, 0, fly, [.008, .05, .036]); fill(24, 30, 0, fly, [.2, .2, .15]); } else { const m: RGB = [.18, .13, .17]; fill(0, 11, 0, 26, m); fill(19, 30, 0, 26, m); fill(0, 11, 34, 60, m); fill(19, 30, 34, 60, m); fill(11, 19, 0, 60, [.45, .1, .11]); fill(0, 11, 26, 34, [.45, .1, .11]); fill(19, 30, 26, 34, [.45, .1, .11]); }
    return;
  }
  for (const { p, c } of cells) { g.layer('plain', { tint: c, rough: .75, dirt: .25 }); for (const s of [1, -1]) { const id = p.map(([u, w]) => { const q = P(u, w), m = N(u, w), dark = .82 + .18 * Math.sin(u * .72 + (v ? 1 : 0)) * s; return g.v(q[0] + m[0] / (Math.hypot(...m) || 1) * .0012 * s, q[1], q[2], m[0] * s, m[1] * s, m[2] * s, u * S, w * S, Math.min(1, dark)); }); for (let i = 1; i + 1 < id.length; i++) if (s > 0) g.tri(id[0], id[i], id[i + 1]); else g.tri(id[0], id[i + 1], id[i]); } }
};

// ---- clocks ----------------------------------------------------------------------
/** White enamel that also glows: a white spot of the print atlas, so it is a pale dial by day. */
const enamel = (g: Geo, glow: number, tint: RGB, on: OnClass = 'night'): P2 => { const u = pr('no-entry'); g.raw(K.PRINT, 90, Math.round(Math.sqrt(glow / 16) * 255), ON[on], tint); return [(u[0] + u[2]) / 2, (u[1] + u[3]) / 2]; };
const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
/** Clock face of radius r towards +z: lit dial, numerals, minute track, hands at twenty to twelve. */
const dial = (g: Geo, lod: Lod, r: number): void => {
  const n = L(lod, 36, 16, 8); let W: RGB = [1, .92, .78];
  const lit = pr('no-entry')[2] > 0; if (lod < 2 || !lit) { g.mat('white-plastic'); disc(g, 0, 0, 0, r, n); }
  if (lod === 2) W = [.84, .77, .65];
  const [u, v] = enamel(g, 1.5, W), c = g.v(0, 0, .003, 0, 0, 1, u, v); let q = -1; for (let i = 0; i <= n; i++) { const a = i / n * TAU, k = g.v(Math.cos(a) * r, Math.sin(a) * r, .003, 0, 0, 1, u, v); if (q >= 0) g.tri(c, q, k); q = k; }
  if (lod === 2) return;
  g.mat('black-plastic'); const z = .006, bar = (x0: number, y0: number, x1: number, y1: number, w0: number, w1 = w0, zz = z): void => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l; g.poly([[x0 - nx * w0, y0 - ny * w0, zz], [x1 - nx * w1, y1 - ny * w1, zz], [x1 + nx * w1, y1 + ny * w1, zz], [x0 + nx * w0, y0 + ny * w0, zz]].reverse() as P3[]); };
  for (let h = 0; h < 12; h++) at(g, 0, 0, 0, () => {
    if (lod === 1) { bar(0, r * .68, 0, r * .9, r * .03); return; }
    const t = ROMAN[h], w = r * .062, y0 = r * .66, y1 = r * .86; let x = -((t.length - 1) * w) / 2; for (const s of t) { if (s === 'I') bar(x, y0, x, y1, r * .014); else if (s === 'V') { bar(x, y0, x - w * .55, y1, r * .013); bar(x, y0, x + w * .55, y1, r * .007); } else { bar(x + w * .5, y0, x - w * .5, y1, r * .013); bar(x - w * .5, y0, x + w * .5, y1, r * .007); } x += w; }
    bar(-r * .1, y1 + r * .012, r * .1, y1 + r * .012, r * .004); bar(0, r * .92, 0, r * .97, r * .012); for (let k = 1; k < 5; k++) { const a = -k / 5 * TAU / 12; bar(-Math.sin(a) * -r * .94, Math.cos(a) * r * .94, -Math.sin(a) * -r * .97, Math.cos(a) * r * .97, r * .005); }
  }, 0, 0, -h / 12 * TAU);
  const hand = (turn: number, l: number, w: number, zz: number): void => at(g, 0, 0, 0, () => { bar(0, -l * .22, 0, l * .72, w, w * .8, zz); bar(0, l * .7, 0, l, w * 1.7, w * .1, zz); }, 0, 0, -turn * TAU);
  hand(11.667 / 12, r * .56, r * .034, .009); hand(40 / 60, r * .86, r * .022, .012); if (lod === 0) disc(g, 0, 0, .012, r * .05, 12, .006);
};
/** Drum clock on a scrolled bracket. Faces look up and down the street. Origin on the wall. */
const wallClock = (g: Geo, lod: Lod): void => {
  const X = .86, r = .4, d = .13, n = L(lod, 32, 14, 8), Y = .12; g.mat('iron-black');
  at(g, 0, Y, X, () => {
    // Drum axis along x
    at(g, 0, 0, 0, () => { turn(g, lod === 2 ? [[r + .03, -d], [r + .03, d]] : [[r, -d + .012], [r + .02, -d - .006], [r + .05, -d], [r + .05, -d + .025], [r + .028, -d + .035], [r + .028, d - .035], [r + .05, d - .025], [r + .05, d], [r + .02, d + .006], [r, d - .012]], n); }, 0, 0, -Q);
    if (lod === 0) { g.mat('gold-leaf'); at(g, 0, 0, 0, () => { turn(g, [[r + .0505, -d + .006], [r + .053, -d + .012], [r + .0505, -d + .019]], n); turn(g, [[r + .0505, d - .019], [r + .053, d - .012], [r + .0505, d - .006]], n); }, 0, 0, -Q); }
    for (const s of [1, -1]) at(g, s * (d - .01), 0, 0, () => dial(g, lod, r), s * Q);
    if (lod < 2) { turn(g.mat('iron-black'), [[.05, r + .02], [.07, r + .04], [.05, r + .07], [.025, r + .1], [.03, r + .12]], L(lod, 12, 6, 4)); turn(g.mat('gold-leaf'), [[.02, r + .115], [.04, r + .15], [.036, r + .18], [.012, r + .22], [0, r + .27]], L(lod, 12, 6, 4)); turn(g.mat('iron-black'), [[0, -r - .15], [.022, -r - .13], [.03, -r - .1], [.02, -r - .07], [.05, -r - .02]], L(lod, 12, 6, 4)); }
  });
  g.mat('iron-black');
  if (lod === 2) { g.box(-.03, .1, 0, .03, .16, X - r, F.py | F.ny | F.px | F.nx); g.box(-.06, -.4, 0, .06, .62, .03, F.all & ~F.nz); return; }
  g.bevel(-.07, -.45, 0, .07, .66, .025, .008); g.bevel(-.022, Y - .025, .02, .022, Y + .025, X - r - .02, .006, true); g.bevel(-.018, Y + r + .06, .02, .018, Y + r + .09, X + .02, .005, true);
  pipe(g, yz(spiral(.2, Y + .28, .15, .025, 3.4, -4.2, L(lod, 24, 11, 5))), .012, L(lod, 6, 3, 3)); pipe(g, yz(spiral(.2, Y - .22, .15, .025, 2.9, 10.5, L(lod, 24, 11, 5))), .012, L(lod, 6, 3, 3)); pipe(g, yz([[.02, Y - .5], [.1, Y - .42], [.26, Y - .37], [.42, Y - .33]]), .012, L(lod, 6, 3, 3));
  if (lod === 0) for (const y of [-.38, .58]) for (const x of [-.04, .04]) at(g, x, y, .025, () => turn(g, [[.011, 0], [.01, .006], [0, .008]], 6), 0, Q);
};
/** Cast-iron pillar clock with four dials. */
const pillarClock = (g: Geo, lod: Lod): void => {
  const n = L(lod, 20, 8, 4), r = .31, c = 3.62, W = .37; g.mat('iron-green');
  if (lod === 2) { facet(g, [[.28, 0], [.23, .95]], 4); turn(g, [[.1, .95], [.085, 3.15]], 3); facet(g, [[W, 3.2], [W, 4.05], [0, 4.5]], 4); }
  else {
    facet(g, L<P2[]>(lod, [[.3, 0], [.3, .12], [.285, .14], [.255, .18], [.245, .22], [.235, .8], [.25, .83], [.27, .86], [.27, .9], [.24, .93], [.17, .98]], [[.3, 0], [.3, .13], [.245, .21], [.235, .8], [.27, .88], [.17, .98]], []), 4);
    turn(g, L<P2[]>(lod, [[.17, .97], [.175, 1.0], [.16, 1.04], [.12, 1.08], [.125, 1.12], [.115, 1.16], [.1, 1.2]], [[.17, .97], [.12, 1.08], [.1, 1.2]], []), n); if (lod === 0) fluted(g, 1.2, 2.82, .094, .076, 12, .15); else turn(g, [[.092, 1.18], [.074, 2.84]], n);
    turn(g, L<P2[]>(lod, [[.076, 2.8], [.094, 2.82], [.096, 2.85], [.08, 2.88], [.085, 2.94], [.13, 3.04], [.18, 3.1], [.19, 3.13]], [[.076, 2.8], [.096, 2.85], [.08, 2.9], [.19, 3.13]], []), n);
    facet(g, L<P2[]>(lod, [[.18, 3.12], [W - .02, 3.18], [W + .01, 3.2], [W + .01, 3.23], [W - .01, 3.245], [W - .01, 3.99], [W + .02, 4.0], [W + .05, 4.03], [W + .05, 4.06], [W, 4.08], [.26, 4.17], [.14, 4.28], [.1, 4.34], [.1, 4.42], [.12, 4.44], [.06, 4.5]], [[.18, 3.12], [W, 3.2], [W - .01, 3.24], [W - .01, 3.99], [W + .05, 4.04], [.26, 4.17], [.1, 4.34], [.12, 4.44], [.06, 4.5]], []), 4);
    turn(g.mat('gold-leaf'), [[.03, 4.49], [.055, 4.54], [.05, 4.58], [.018, 4.62], [.01, 4.74], [0, 4.76]], L(lod, 12, 6, 4)); if (lod === 0) { turn(g, [[.0965, 2.838], [.099, 2.85], [.0965, 2.862]], n); facet(g, [[.271, .872], [.2735, .88], [.271, .888]], 4); facet(g, [[W + .051, 4.036], [W + .0535, 4.045], [W + .051, 4.054]], 4); }
    if (lod === 0) for (let k = 0; k < 4; k++) at(g, 0, 0, 0, () => { g.mat('iron-green').bevel(-.17, .3, .235, .17, .72, .246, .006, true); }, k * Q);
  }
  for (let k = 0; k < 4; k++) at(g, 0, 0, 0, () => at(g, 0, c, W - .008 + (lod === 2 ? .012 : 0), () => { dial(g, lod, r); if (lod < 2) { g.mat('iron-green'); facing(g, 0, 0, 0, () => turn(g, [[r + .035, -.004], [r + .03, .016], [r + .008, .02], [r - .002, .01]], L(lod, 32, 14, 8))); } }), k * Q);
};

export const STOPS: PropLib = {
  'bus-stop': { variants: 1, far: [15, 45, 220], build: (g, lod) => { stop(g, lod); settle(g); } },
  'bus-shelter': { variants: 2, far: [20, 60, 260], build: shelter },
  'speed-camera': { variants: 2, far: [16, 50, 240], build: (g, lod, v) => { if (v === 0) boxCamera(g, lod); else averageCamera(g, lod); settle(g); } },
  flagpole: { variants: 2, far: [25, 70, 280], build: (g, lod, v) => { flag(g, lod, v); settle(g, 0); } },
  clock: { variants: 2, far: [18, 60, 300], build: (g, lod, v) => { if (v === 0) wallClock(g, lod); else pillarClock(g, lod); settle(g, v ? .3 : 0); } },
};
