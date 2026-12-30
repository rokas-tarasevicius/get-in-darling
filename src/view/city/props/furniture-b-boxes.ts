/** Red boxes, bins, boards and kiosks: the things that stand on a London pavement. */
import { F, type Geo } from '../kit/geo';
import type { MatDef, RGB } from '../kit/mats';
import { pr } from '../kit/print';
import { Rng } from '../kit/rng';
import { block, blooms, bush, bv, clamp, crop, crown, disc, foot, glow, leaves, lerp, noise, panel, PI, sheet, shell, skin, TAU, turn, type Lod, type V2, type V3 } from './furniture-b-kit';

/** The kiosks of the nineties and since, black steel and smoked glass, with a poster on the back: twice as many as the red ones are left. */
function booth(g: Geo, lod: Lod): void {
  const W = .45, H = 2.26, y0 = .26, y1 = 1.98, i0 = g.nv, dark = (): Geo => g.mat('iron-black', { tint: [.03, .031, .034], rough: .5 });
  dark(); if (lod === 2) { g.box(-W, 0, -W, W, H, W, F.all & ~F.ny); for (const s of [0, 1, 3]) { g.push().rotY(s * PI / 2); g.glass([.03, .034, .036]); g.rect(-W + .06, y0, W - .06, y1, W + .006); g.pop(); } g.push().rotY(PI); sheet(g, 'advert-1', -W + .05, .42, W - .05, 1.92, W + .008, .2, 'night'); g.pop(); return; }
  bv(g, lod, -W, 0, -W, W, .07, W, .01); bv(g, lod, -W - .015, y1, -W - .015, W + .015, H - .05, W + .015, .012, true); bv(g, lod, -W + .05, H - .05, -W + .05, W - .05, H, W - .05, .02);
  for (const x of [-W, W - .055]) for (const z of [-W, W - .055]) bv(g, lod, x, .07, z, x + .055, y1, z + .055, .006);
  for (let s = 0; s < 4; s++) {
    g.push().rotY(s * PI / 2); dark(); if (s === 2) { bv(g, lod, -W + .05, .12, W - .05, W - .05, y1, W - .015, .004); sheet(g, 'advert-1', -W + .07, .42, W - .07, 1.9, W - .012, .2, 'night'); g.pop(); continue; }
    for (const y of [y0, 1.06, y1 - .05]) bv(g, lod, -W + .05, y, W - .045, W - .05, y + .05, W - .012, .004); g.glass([.03, .034, .036]); g.rect(-W + .055, y0 + .05, W - .055, 1.06, W - .03); g.rect(-W + .055, 1.11, W - .055, y1 - .05, W - .03);
    g.layer('plain', { tint: [.72, .74, .76], rough: .5 }); g.rect(-W + .05, y1 + .07, W - .05, y1 + .15, W + .0165); if (!s) { g.layer('metal-panel', { tint: [.55, .56, .58], rough: .4 }); g.box(W - .1, 1.0, W - .012, W - .075, 1.32, W + .025); } g.pop();
  }
  foot(g, i0);
}

/** K6 kiosk, 2.44 m tall. The roof is a sail dome: a ball cut by four walls, which is what makes the curved pediments. */
export function phonebox(g: Geo, lod: Lod, v: number): void {
  if (v === 2) return booth(g, lod);
  const A = .45, R = .9, dome = (x: number, z: number): number => 2.44 - R + Math.sqrt(R * R - x * x - z * z), grub = v === 1, Y0 = .365, Y1 = 1.935, X = .325, i0 = g.nv;
  const red = (o: Omit<MatDef, 'layer'> = {}): Geo => g.mat('red-post', grub ? { tint: [.36, .017, .014], rough: .8, dirt: .75, ...o } : o);
  const lit = (y: number): number => lerp(.012, grub ? .1 : .17, clamp((y - .2) / 1.75) ** 1.8), RED: RGB = [.42, .014, .01], WARM: RGB = [1, .8, .5];
  const sign = (z: number): void => g.print(crop('phonebox-sign', .014, .062), -.318, 2.018, .318, 2.129, z, .55, 'night');
  if (lod === 2) {
    for (let s = 0; s < 4; s++) {
      g.push().rotY(s * PI / 2); g.mat('iron-black'); g.rect(-.46, 0, .46, .125, .46); red();
      if (s !== 2) { g.rect(-A, .125, A, Y0, A); g.rect(-A, Y0, -X, Y1, A); g.rect(X, Y0, A, Y1, A); glow(g, [1, .6, .42], (_, t) => lit(lerp(Y0, Y1, t)) * .5, -X, Y0, X, Y1, A, 1, 1, 'night', false, .4); red(); g.rect(-A, Y1, A, 2.176, A); } else g.rect(-A, .125, A, 2.176, A);
      g.poly([[-A, 2.176, A], [A, 2.176, A], [0, dome(0, A), A]]); g.poly([[-A, 2.176, A], [0, dome(0, A), A], [0, 2.44, 0]]); g.poly([[0, dome(0, A), A], [A, 2.176, A], [0, 2.44, 0]]);
      if (s !== 2) sign(A + .015); g.pop();
    }
    return;
  }
  g.mat('iron-black', { dirt: .6 }); bv(g, lod, -.466, 0, -.466, .466, .125, .466, .012);
  g.mat('concrete', { tint: [.5, .48, .45] }); g.ao = .6; g.flat(-.42, -.42, .42, .42, .128); g.ao = 1;
  for (let s = 0; s < 4; s++) {
    g.push().rotY(s * PI / 2); const zF = .434, back = s === 2;
    red(); bv(g, lod, -A, .12, A - .076, -A + .076, 2.16, A, .009);
    if (!lod) { g.tube([[-.362, .13, .436], [-.362, 1.983, .436], [.362, 1.983, .436], [.362, .13, .436]], .0095, 6); g.tube([[-.34, .3, .436], [-.34, 1.95, .436], [.34, 1.95, .436], [.34, .3, .436]], .006, 5); }
    if (back) { bv(g, lod, -.375, .12, .4, .375, 2, zF, .006); panel(g, -.3, .32, .3, 1.9, zF + .001, .02, -.008); }
    else {
      bv(g, lod, -.375, .12, .404, .375, Y0, zF, .006); bv(g, lod, -.375, Y1, .404, .375, 2, zF, .006); bv(g, lod, -.375, Y0, .404, -X, Y1, zF, .006); bv(g, lod, X, Y0, .404, .375, Y1, zF, .006);
      panel(g, -.3, .155, .3, .335, zF + .001, .014, -.006);
      for (const [a, b, c, d] of [[-.375, .13, .375, Y0], [-.375, Y1, .375, 2], [-.375, Y0, -X, Y1], [X, Y0, .375, Y1]]) glow(g, RED, (_, t) => lit(lerp(b, d, t)), a, b, c, d, .4035, 1, 1, 'night', true);
      const bar = (x0: number, y0: number, x1: number, y1: number, hz: boolean): void => {
        const b = .005, z1 = .43, z0 = .406, e = hz ? 0 : b, f = hz ? b : 0; red();
        if (lod) g.rect(x0, y0, x1, y1, z1);
        else {
          g.rect(x0 + e, y0 + f, x1 - e, y1 - f, z1);
          if (hz) { g.poly([[x0, y0, z1 - b], [x1, y0, z1 - b], [x1, y0 + b, z1], [x0, y0 + b, z1]]); g.poly([[x0, y1 - b, z1], [x1, y1 - b, z1], [x1, y1, z1 - b], [x0, y1, z1 - b]]); g.flat(x0, z0, x1, z1 - b, y1); g.flat(x0, z0, x1, z1 - b, y0, false); }
          else { g.poly([[x0, y0, z1 - b], [x0 + b, y0, z1], [x0 + b, y1, z1], [x0, y1, z1 - b]]); g.poly([[x1 - b, y0, z1], [x1, y0, z1 - b], [x1, y1, z1 - b], [x1 - b, y1, z1]]); g.side(z0, y0, z1 - b, y1, x1, true); g.side(z0, y0, z1 - b, y1, x0, false); }
        }
        glow(g, RED, (_, t) => lit(lerp(y0, y1, t)), x0, y0, x1, y1, z0, 1, 1, 'night', true);
      };
      for (let k = 1; k < 8; k++) { const y = lerp(Y0, Y1, k / 8); bar(-X, y - .0115, X, y + .0115, true); }
      for (const x of [-.22, .22]) bar(x - .0135, Y0, x + .0135, Y1, false);
    }
    // opal sign, cornice, pediment with its roll moulding, crown
    red(); bv(g, lod, -.38, 2, .4, .38, 2.15, .446, .006);
    sign(.4475); red();
    if (!lod) g.tube([[-.33, 2.01, .447], [.33, 2.01, .447], [.33, 2.134, .447], [-.33, 2.134, .447]], .008, 5, true);
    bv(g, lod, -.462, 2.15, .4, .462, 2.176, .462, .006);
    const m = lod ? 6 : 14, arc = Array.from({ length: m + 1 }, (_, i): V2 => { const x = lerp(A, -A, i / m); return [x, dome(x, A) + .004]; });
    g.prism([[-A, 2.17], [A, 2.17], ...arc], .4, A, false, false);
    if (!lod) { g.tube(arc.map(([x, y]): V3 => [x * 1.012, y - .006, A + .002]), .0115, 6); g.tube(arc.slice(1, -1).map(([x, y]): V3 => [x * .93, y - .028, A + .001]), .005, 5); }
    if (!grub) g.mat('gold-leaf', { metal: .55, rough: .4, dirt: .3 }); crown(g, lod, 0, 2.2, A, .115); g.pop();
  }
  red({ dirt: .6 }); const n = lod ? 5 : 12; skin(g, n, n, (i, j) => { const x = lerp(-A, A, i / n), z = lerp(A, -A, j / n); return [x, dome(x, z), z]; });
  // inside: lamp, lit back board, the telephone in front of it
  glow(g, [.85, .68, .45], (u, t) => lit(lerp(.13, 1.99, t)) * (1 - .7 * Math.abs(u - .5)) * (.8 + .5 * noise(u * 5, t * 7, 1, 3)), -.375, .13, .375, 1.99, -.398, lod ? 1 : 4, lod ? 2 : 5, 'night');
  g.push().move(0, 1.985, 0).rotX(PI / 2); glow(g, WARM, () => .16, -.38, -.38, .38, .38, 0, 1, 1, 'night'); g.emit(WARM, 3, 'night'); if (lod) g.rect(-.1, -.1, .1, .1, .015); else g.bevel(-.1, -.1, 0, .1, .1, .03, .01, true); g.pop();
  g.mat('black-plastic', { rough: .35 }); bv(g, lod, -.19, .98, -.398, .2, 1.62, -.37, .008);
  g.mat('steel', { metal: .5, rough: .45 }); bv(g, lod, -.13, 1.04, -.37, .15, 1.46, -.27, .015);
  if (!lod) {
    g.mat('black-plastic'); limb3(g, [[-.1, 1.42, -.25], [-.115, 1.33, -.215], [-.115, 1.21, -.215], [-.1, 1.12, -.25]], .017); g.sphere(-.1, 1.42, -.245, .03, 8); g.sphere(-.1, 1.12, -.245, .03, 8);
    g.tube([[-.1, 1.1, -.24], [-.06, .92, -.2], [.04, .88, -.2], [.08, 1.04, -.3]], .006, 5);
    for (let k = 0; k < 12; k++) g.box(-.02 + (k % 3) * .034, 1.14 + (k / 3 | 0) * .034, -.27, .005 + (k % 3) * .034, 1.165 + (k / 3 | 0) * .034, -.264, 16);
    g.emit([.35, .8, .5], .16, 'night'); g.rect(-.02, 1.33, .1, 1.38, -.269);
    g.mat('steel-galv'); g.bevel(-.18, .9, -.398, .19, .92, -.24, .004, true);
  }
  sheet(g, 'notice', -.35, 1.2, -.2, 1.62, -.396, .1, 'night');
  // the door: gaps, pull, hinges
  g.mat('black-rubber'); for (const x of [-.351, .351]) g.rect(x - .002, .135, x + .002, 1.978, .4352); g.rect(-.351, .135, .351, .139, .4352);
  if (!lod) {
    g.mat('brass', { tint: [.4, .3, .15], rough: .4, dirt: .5 }); g.bevel(-.362, 1.02, .434, -.337, 1.17, .439, .002); g.tube([[-.349, 1.035, .437], [-.349, 1.042, .466], [-.349, 1.148, .466], [-.349, 1.155, .437]], .0055, 6);
    red(); for (const y of [.42, 1.12, 1.82]) g.cyl(.352, .44, y, y + .09, .009, .009, 6);
  }
  if (grub) {
    const r = new Rng(61); for (const [s, x, y, w, t] of [[0, .17, .25, .13, .12], [3, .14, .26, .1, -.1], [1, .348, 1.42, .05, .05]] as const) { g.push().rotY(s * PI / 2).move(x, y, zz(s, y)).rotZ(t + r.r(-.03, .03)); sheet(g, 'sticker-1', -w / 2, -w / 2, w / 2, w / 2, 0, 0, 'always', [.85, .82, .78]); g.pop(); }
    for (const [s, name, x, y, w] of [[1, 'graffiti-1', 0, .27, .55], [2, 'graffiti-2', 0, 1.2, .55], [3, 'graffiti-3', .02, 1.5, .5]] as const) { g.push().rotY(s * PI / 2); sheet(g, name, x - w / 2, y - w / 2, x + w / 2, y + w / 2, .4455); g.pop(); }
  }
  foot(g, i0, .35, .5);
}
const zz = (s: number, y: number): number => (y < .34 ? .4425 : s === 0 && y > 1.3 ? .4365 : .4315);
const limb3 = (g: Geo, p: readonly V3[], r: number): void => g.tube(p, r, 6);

/** Cylindrical posting box, and the oval one with two slots. */
export function pillarbox(g: Geo, lod: Lod, v: number): void {
  const n = [44, 18, 7][lod], kx = v ? 1.62 : 1, kz = v ? 1.1 : 1, r = .235, i0 = g.nv, red = (): Geo => g.mat('red-post', { rough: .5 }), seg = (a: number): number => Math.max(3, Math.round(a / TAU * n * (v ? 1.2 : 1)));
  const at = (t: number, off = 0): Geo => g.push().move(Math.sin(t) * r * kx, 0, Math.cos(t) * r * kz).rotY(Math.atan2(Math.sin(t) / kx, Math.cos(t) / kz)).move(0, 0, off);
  g.mat('iron-black', { rough: .7 });
  if (lod === 2) {
    turn(g, [[.268, 0], [.268, .2], [r, .2]], n, kx, kz); red(); turn(g, [[r, .2], [r, 1.39]], n, kx, kz); turn(g, [[r, 1.39], [.29, 1.44], [.29, 1.53], [0, 1.6]], n, kx, kz);
    for (const t of v ? [-.47, .47] : [0]) { at(t, .02); g.mat('iron-black'); g.rect(-.1, 1.2, .1, 1.24, 0); if (!v) sheet(g, 'pillarbox-plate', -.075, .86, .075, 1.06, .01); g.pop(); }
    return;
  }
  turn(g, [[.27, 0], [.27, .165], [.258, .19], [.243, .2]], n, kx, kz); red();
  turn(g, [[r, .2], [r, 1.385], [.25, 1.4], [.25, 1.415], [.242, 1.422], [.242, 1.44], [.262, 1.455], [.284, 1.462]], n, kx, kz);
  // the milled edge of the cap
  const c = lod ? 0 : v ? 58 : 44; if (lod) turn(g, [[.29, 1.462], [.29, 1.522]], n, kx, kz);
  for (let k = 0; k < c; k++) { const P = (q: number, R: number, y: number): V3 => [Math.sin(q / c * TAU) * R * kx, y, Math.cos(q / c * TAU) * R * kz], a = .29, b = .281; g.poly([P(k, a, 1.462), P(k + .6, a, 1.462), P(k + .6, a, 1.522), P(k, a, 1.522)]); g.poly([P(k + .6, a, 1.462), P(k + .68, b, 1.462), P(k + .68, b, 1.522), P(k + .6, a, 1.522)]); g.poly([P(k + .68, b, 1.462), P(k + .92, b, 1.462), P(k + .92, b, 1.522), P(k + .68, b, 1.522)]); g.poly([P(k + .92, b, 1.462), P(k + 1, a, 1.462), P(k + 1, a, 1.522), P(k + .92, b, 1.522)]); }
  turn(g, [[.292, 1.522], [.292, 1.532], [.276, 1.54], [.2, 1.572], [.1, 1.592], [0, 1.6]], n, kx, kz);
  // door, slightly proud, with its dark gap
  const da = v ? 1.0 : .86, ds = seg(da * 2); g.mat('black-rubber'); turn(g, [[r + .0015, .35], [r + .0015, 1.13]], ds, kx, kz, -da - .014, da + .014);
  red(); turn(g, [[r, .358], [r + .007, .362], [r + .007, 1.118], [r, 1.122]], ds, kx, kz, -da, da);
  for (const t of v ? [-.47, .47] : [0]) {
    const w = v ? .3 : .6, s = seg(w * 2); red(); turn(g, [[r, 1.17], [r + .012, 1.178], [r + .012, 1.268], [r + .024, 1.276], [r + .024, 1.29], [r, 1.304]], s, kx, kz, t - w, t + w);
    g.mat('black-rubber', { tint: [.004, .004, .004] }); g.ao = .15; turn(g, [[r + .0135, 1.205], [r + .0135, 1.243]], s, kx, kz, t - w * .84, t + w * .84); g.ao = 1;
    at(v ? t * .82 : 0, .004); red(); bv(g, lod, -.088, .845, -.03, .088, 1.075, .012, .004); g.mat('white-plastic', { tint: [.62, .57, .42], dirt: .25 }); g.rect(-.078, .855, .078, 1.065, .0125); sheet(g, 'pillarbox-plate', -.078, .855, .078, 1.065, .0135); g.pop();
  }
  red(); at(0, .006); crown(g, lod, 0, .69, 0, .12); if (!lod) { for (const x of [-.045, .045]) g.bevel(x - .008, .56, -.002, x + .008, .66, .005, .002); g.bevel(-.07, .555, -.002, .07, .567, .005, .002); g.bevel(-.07, .653, -.002, .07, .665, .005, .002); } g.pop();
  if (!lod) {
    at(da - .12, .006); g.mat('brass', { metal: .7 }); g.push().rotX(PI / 2).lathe([[.02, 0], [.02, .006], [.012, .01], [0, .01]], 12); g.pop(); g.mat('black-rubber'); g.rect(-.002, -.01, .002, .006, .0105); g.pop();
    red(); for (const y of [.45, 1.0]) { at(-da - .02, .006); g.cyl(0, 0, y, y + .07, .01, .01, 8); g.pop(); }
  }
  foot(g, i0, .3, .5);
}

/** Three arrows chasing each other in white: the recycling half. */
const arrows = (g: Geo, x: number, y: number, z: number, s: number): void => { g.layer('plain', { tint: [.62, .64, .64], rough: .5, dirt: .5 }); for (let k = 0; k < 3; k++) { g.push().move(x, y, z).rotZ(k * TAU / 3); g.poly([[-.72 * s, -.62 * s, 0], [.28 * s, -.62 * s, 0], [.28 * s, -.34 * s, 0], [-.56 * s, -.34 * s, 0]]); g.poly([[.28 * s, -.82 * s, 0], [.74 * s, -.48 * s, 0], [.28 * s, -.14 * s, 0]]); g.pop(); } };
/** 0 square steel litter bin, 1 heritage drum with gold bands, 2 double recycling bin. */
export function bin(g: Geo, lod: Lod, v: number): void {
  const i0 = g.nv, n = [32, 14, 8][lod];
  const mess = (hx: number, hz: number, y: number): void => { // liner turned over the rim and what people left on top
    g.mat('black-rubber', { tint: [.005, .005, .005] }); g.flat(-hx, -hz, hx, hz, y - .06);
    if (lod) return; const r = new Rng(9 + v), m = 40; g.mat('bin-bag');
    skin(g, m, 2, (i, j) => { const t = i / m * TAU, c = Math.cos(t), s = Math.sin(t), k = (Math.abs(c) ** 6 + Math.abs(s) ** 6) ** (-1 / 6), o = j === 1 ? .012 : j ? -.03 : .014; return [s * k * (hx + o), y + (j === 1 ? .012 : j ? -.05 : -.09 - .03 * Math.sin(i * 2.3)) + .008 * Math.sin(i * 1.7), c * k * (hz + o)]; }, { wrap: true, crease: .5 });
    g.push().move(hx * .4, y - .05, hz * .3).rotZ(.5).rotX(.3); g.mat('white-plastic'); g.lathe([[.028, 0], [.04, .1], [.042, .1]], 12); g.mat('black-plastic'); g.lathe([[.043, .1], [.042, .112], [0, .113]], 12); g.pop();
    g.push().move(-hx * .3, y - .03, hz * .45).rotX(-.5).rotY(.4); g.layer('plain', { tint: [.5, .36, .2], rough: .9 }); g.bevel(-.09, 0, -.06, .09, .05, .06, .01, true); g.pop(); void r;
  };
  if (v === 0) {
    g.mat('iron-black', { tint: [.035, .038, .042] }); if (lod < 2) bv(g, lod, -.22, 0, -.21, .22, .07, .21, .01); bv(g, lod, -.26, lod === 2 ? 0 : .07, -.245, .26, .86, .245, .022);
    for (const x of [-1, 1]) for (const z of [-1, 1]) { const X = x * .235, Z = z * .22; if (lod < 2) bv(g, lod, X - .02, .86, Z - .02, X + .02, 1.1, Z + .02, .005); }
    if (lod === 2) { g.mat('black-rubber'); g.box(-.24, .86, -.225, .24, 1.1, .225, 51); g.mat('iron-black', { tint: [.035, .038, .042] }); }
    block(g, lod === 2 ? [[.025, 1.09], [.025, 1.15], [-.1, 1.22]] : [[-.02, 1.088], [.024, 1.09], [.028, 1.1], [.028, 1.145], [.02, 1.155], [-.06, 1.195], [-.13, 1.215]], .26, .245);
    if (lod < 2) { block(g, [[-.02, 1.09], [-.24, 1.09]], .26, .245, false); g.mat('steel', { metal: .7, rough: .45 }); block(g, [[.002, .8], [.006, .803], [.006, .845], [.002, .848]], .26, .245, false); bv(g, lod, -.09, 1.2, -.05, .09, 1.225, .05, .004); mess(.235, .22, .86); if (!lod) { g.mat('iron-black', { tint: [.035, .038, .042] }); g.cyl(.225, .247, .42, .5, .012, .012, 8); } }
    for (const s of [0, 1]) { g.push().rotY(s * PI); sheet(g, 'litter-bin', -.19, .14, .19, .74, lod === 2 ? .255 : .2465); g.pop(); if (lod === 2) break; }
  } else if (v === 1) {
    const blk = (): Geo => g.mat('iron-black', { rough: .6 }), gold = (): Geo => g.mat('gold-leaf', { metal: .6, rough: .4, dirt: .3 }); blk();
    turn(g, lod === 2 ? [[.27, 0], [.25, .1], [.275, .74]] : [[.285, 0], [.285, .045], [.262, .06], [.25, .1], [.25, .13], [.262, .7], [.28, .725], [.283, .75], [.27, .765], [.252, .765]], n);
    turn(g, lod === 2 ? [[.3, 1.04], [.14, 1.18], [0, 1.24]] : [[.0, 1.0], [.285, 1.0], [.3, 1.01], [.3, 1.045], [.28, 1.065], [.2, 1.13], [.11, 1.17], [.05, 1.185], [.045, 1.2], [.05, 1.22], [.03, 1.245], [0, 1.25]], n);
    if (lod === 2) { g.mat('black-rubber'); turn(g, [[.24, .74], [.24, 1.04]], n); gold(); for (const [y, R] of [[.14, .262], [.62, .278]]) turn(g, [[R, y], [R, y + .022]], n); return; }
    for (let k = 0; k < 6; k++) { const t = (k + .5) / 6 * TAU; g.bar(Math.sin(t) * .262, .74, Math.cos(t) * .262, Math.sin(t) * .272, 1.01, Math.cos(t) * .272, .014, lod ? 4 : 8); }
    if (!lod) for (let k = 0; k < 18; k++) { const t = k / 18 * TAU; g.bar(Math.sin(t) * .251, .15, Math.cos(t) * .251, Math.sin(t) * .26, .6, Math.cos(t) * .26, .009, 5); }
    gold(); for (const [y, R] of [[.135, .2555], [.62, .2625], [.69, .264]]) turn(g, [[R, y], [R + .004, y + .003], [R + .004, y + .013], [R, y + .016]], n);
    g.mat('black-rubber', { tint: [.005, .005, .005] }); turn(g, [[.255, .76], [.24, .7], [0, .7]], n);
    if (!lod) { g.mat('bin-bag'); skin(g, 40, 2, (i, j) => { const t = i / 40 * TAU, R = [.288, .284, .25][j] + .004 * Math.sin(i * 2.1); return [Math.sin(t) * R, [.7 - .02 * Math.sin(i * 1.3), .772, .73][j], Math.cos(t) * R]; }, { wrap: true, crease: .5 }); }
    g.mat('iron-black'); bv(g, lod, -.125, .2, .2, .125, .57, .274, .006); sheet(g, 'litter-bin', -.12, .205, .12, .565, .2755);
  } else {
    const W = .53; g.mat('iron-grey', { tint: [.09, .095, .1] }); if (lod < 2) bv(g, lod, -W + .03, 0, -.2, W - .03, .06, .2); bv(g, lod, -W, lod === 2 ? 0 : .06, -.24, W, 1.2, .2, .018);
    g.push().move(0, 1.2, -.02).rotX(.1); g.mat('steel', { metal: .6, rough: .5 }); bv(g, lod, -W - .02, .01, -.25, W + .02, .04, .27, .008, true); g.pop();
    const T: readonly RGB[] = [[.03, .032, .035], [.02, .1, .26]];
    for (const k of [0, 1]) {
      const x = k ? .265 : -.265; g.layer('metal-paint', { tint: T[k], rough: .7, dirt: .5 }); bv(g, lod, x - .245, .1, .19, x + .245, 1.15, .215, .01);
      if (lod < 2) { g.mat('steel', { metal: .6, rough: .5 }); g.push().move(x, 0, 0); if (k) { g.push().move(0, .96, .214).rotX(PI / 2); g.lathe([[.1, 0], [.1, .012], [.082, .014]], lod ? 12 : 28); g.pop(); g.mat('black-rubber', { tint: [.004, .004, .004] }); disc(g, 0, .96, .2165, .083, lod ? 12 : 28); } else { bv(g, lod, -.16, .87, .21, .16, 1.05, .226, .008); g.mat('black-rubber', { tint: [.004, .004, .004] }); g.rect(-.142, .888, .142, 1.032, .2268); } g.pop(); }
      else { g.mat('black-rubber'); g.rect(x - .12, .88, x + .12, 1.04, .225); }
      if (k) arrows(g, x, .56, lod === 2 ? .225 : .2165, .105); else sheet(g, 'litter-bin', x - .16, .28, x + .16, .8, lod === 2 ? .225 : .2165);
      if (!lod) { g.mat('steel', { metal: .7 }); g.push().move(x + (k ? -.21 : .21), .62, .215).rotX(PI / 2); g.lathe([[.014, 0], [.014, .006], [0, .007]], 10); g.pop(); }
    }
    if (!lod) { g.push().move(-.36, .28, .2165).rotZ(.1); sheet(g, 'sticker-1', -.05, -.05, .05, .05, 0); g.pop(); }
  }
  foot(g, i0, .25, .5);
}

/** Pavement A-boards. */
export function aboard(g: Geo, lod: Lod, v: number): void {
  const H = [1.05, 1.12, 1, 1][v], W = [.33, .3, .32, .34][v], t = [.2, .19, .21, .18][v], i0 = g.nv, name = ['menu-1', 'menu-plain', 'menu-3', 'let-1'][v], f = .035;
  const frame = (): Geo => (v === 0 ? g.mat('timber', { tint: [.42, .24, .12], rough: .8 }) : v === 3 ? g.mat('aluminium', { dirt: .4 }) : v === 2 ? g.mat('wood-gloss', { tint: [.05, .09, .07] }) : g.mat('timber-dark', { tint: [.03, .028, .027] }));
  for (const s of [0, 1]) {
    g.push().rotY(s * PI).move(0, 0, Math.sin(t) * H + .012).rotX(-t); frame();
    if (lod === 2) g.box(-W, 0, -.03, W, H, 0, 55);
    else {
      bv(g, lod, -W, 0, -.032, -W + f, H, 0, .004); bv(g, lod, W - f, 0, -.032, W, H, 0, .004); bv(g, lod, -W + f, H - f, -.03, W - f, H, -.002, .004, true); bv(g, lod, -W + f, .12, -.03, W - f, .12 + f, -.002, .004, true);
      g.layer('plain', { tint: v === 3 ? [.6, .6, .58] : [.02, .021, .021], rough: .75, dirt: .4 }); g.box(-W + f, .14, -.022, W - f, H - f, -.012);
    }
    sheet(g, name, -W + f, .12 + f, W - f, H - f, lod === 2 ? .006 : -.0105, v === 3 ? 0 : 0); g.pop();
  }
  if (!lod) { g.mat('steel-galv'); for (const x of [-W + .015, W - .015]) { g.cyl(x, 0, H * Math.cos(t) - .02, H * Math.cos(t) + .006, .011, .011, 8); g.tube([[x, .3, .2], [x, .27, 0], [x, .3, -.2]], .003, 4); } if (v === 0) { g.mat('white-plastic'); g.bar(-.05, .157, .19, .02, .157, .19, .005, 5); } }
  foot(g, i0, .3, .55);
}

const BLOOM: readonly RGB[] = [[.5, .02, .025], [.75, .42, .03], [.6, .14, .26], [.72, .7, .62], [.26, .07, .42], [.7, .2, .04]], STEM: readonly RGB[] = [[.8, 1.05, .8], [.55, .8, .7]];
/** 0 newspaper and flower stall, 1 street hub with a lit advert, 2 parking machine. */
export function kiosk(g: Geo, lod: Lod, v: number): void {
  const i0 = g.nv, r = new Rng(300 + v), WARM: RGB = [1, .6, .25];
  if (v === 0) {
    const W = 1.2, D = .75, grn = (o: Omit<MatDef, 'layer'> = {}): Geo => g.mat('iron-green', { tint: [.018, .056, .037], ...o });
    grn(); if (lod === 2) { g.box(-W, 0, -D, W, .92, D, 55); g.box(-W, .92, -D, W, 2.25, -D + .05, 39); g.side(-D, .92, D, 2.25, W, true); g.side(-D, .92, D, 2.25, -W, false); glow(g, WARM, (_, t) => lerp(.02, .075, t), -W, .92, .3, 2.2, D - .1, 1, 1, 'always', false, .4); g.layer('metal-shutter', { tint: [.9, 1, .95], dirt: .6 }); g.rect(.3, .92, W, 2.2, D - .1); skin(g, 9, 2, (i, j) => [lerp(-W, W, i / 9), [.2, .5, .66][j], D + [.42, .5, .2][j]], { paint: (_p, i, j) => { const c = BLOOM[(i * 5 + 1) % BLOOM.length]; g.layer('plain', { tint: j === 1 ? [c[0] * .6, c[1] * .6 + .03, c[2] * .6] : [.03, .055, .022], rough: .8 }); } }); grn(); block(g, [[.22, 2.2], [.22, 2.32], [-.55, 2.78]], W, D); return; }
    bv(g, lod, -W, 0, -D, W, .08, D, .01);
    // back and side walls: framed panels
    for (const [w, d, q] of [[W, D, 2], [D, W, 1], [D, W, 3]] as const) {
      g.push().rotY(q * PI / 2); const k = q === 2 ? 4 : 3; bv(g, lod, -w, .08, d - .05, w, 2.24, d - .02, .004);
      for (let i = 0; i <= k; i++) { const x = lerp(-w + .03, w - .03, i / k); bv(g, lod, x - .03, .08, d - .03, x + .03, 2.24, d, .005); }
      for (const y of [.08, 1.0, 2.14]) bv(g, lod, -w, y, d - .03, w, y + .1, d - .001, .005);
      if (!lod) for (let i = 0; i < k; i++) { const a = lerp(-w + .03, w - .03, i / k) + .05, b = lerp(-w + .03, w - .03, (i + 1) / k) - .05; panel(g, a, .2, b, .98, d - .019, .03, -.008); panel(g, a, 1.12, b, 2.12, d - .019, .03, -.008); }
      g.pop();
    }
    // front: counter, posts, roller box with the shutter part way down on one side
    bv(g, lod, -W, .08, D - .06, W, .9, D - .02, .005); g.mat('timber', { tint: [.4, .25, .14] }); bv(g, lod, -W + .02, .9, D - .5, W - .02, .94, D + .1, .008, true); grn();
    for (const x of [-W + .04, .28, W - .04]) bv(g, lod, x - .04, .08, D - .07, x + .04, 2.24, D, .008); bv(g, lod, -W, 2.06, D - .16, W, 2.24, D + .01, .01, true);
    g.layer('metal-shutter', { tint: [.9, 1, .95], rough: 1, dirt: .6 }); g.rect(.32, .94, W - .08, 2.06, D - .05);
    // lit inside
    glow(g, WARM, (u, t) => lerp(.02, .105, t) * (1 - .6 * Math.abs(u - .5)), -W + .06, .9, .3, 2.2, -D + .06, 3, 3, 'always', false, .4); g.emit([1, .8, .52], 5, 'always'); g.bar(-W + .25, 2.03, .25, .1, 2.03, .25, .018, 6);
    for (const y of [1.18, 1.48, 1.78]) { g.mat('timber-dark'); g.box(-W + .06, y, -D + .06, .28, y + .02, -D + .3); for (let x = -W + .09; x < .13; x += lod ? .34 : .17) { g.push().move(x, y + .02, -D + .24).rotX(-.22); sheet(g, r.pick(['poster-1', 'poster-2', 'poster-3', 'poster-4', 'poster-5', 'poster-6', 'poster-7', 'poster-8', 'menu-3', 'advert-1', 'advert-3', 'advert-4']), 0, 0, lod ? .32 : .16, .23, 0, .05, 'always', [.85, .85, .85]); g.pop(); } }
    // papers on the counter front
    const P = ['menu-1', 'poster-1', 'poster-2', 'poster-3', 'poster-4', 'menu-plain', 'poster-5']; for (let k = 0; k < (lod ? 4 : 7); k++) { const x = -1.02 + k * (lod ? .52 : .3); g.push().move(x, .5, D - .01).rotX(-.12); g.layer('plain', { tint: [.6, .58, .52], rough: .8 }); g.box(-.12, 0, -.01, .12, .33, .008, 23); sheet(g, P[k], -.115, .005, .115, .325, .0095); g.pop(); }
    if (!lod) { g.mat('steel-galv'); for (const y of [.52, .72]) g.bar(-W + .06, y, D + .015, W - .06, y, D + .015, .005, 5); }
    // roof: hipped, dark green, with a lead roll and a finial
    grn({ tint: [.016, .055, .036] }); block(g, [[.0, 2.24], [.2, 2.24], [.23, 2.26], [.23, 2.33], [.21, 2.35]], W, D, false); g.layer('metal-paint', { tint: [.018, .05, .035], rough: 1, dirt: .7 }); block(g, [[.21, 2.35], [-.12, 2.47], [-.5, 2.68], [-.62, 2.8]], W, D);
    if (!lod) { grn(); for (const s of [0, 1, 2, 3]) { const sx = s & 1 ? 1 : -1, sz = s & 2 ? 1 : -1; g.tube(([[.21, 2.355], [-.12, 2.475], [-.5, 2.685], [-.62, 2.805]] as V2[]).map(([o, y]): V3 => [sx * (W + o), y, sz * (D + o)]), .018, 5); } for (let x = -W - .1; x <= W + .1; x += .1) g.sphere(x, 2.235, D + .215, .018, 5); g.lathe([[.06, 2.8], [.03, 2.84], [.05, 2.88], [.02, 2.93], [0, 2.99]], 10); }
    // buckets of flowers on a step in front
    g.mat('timber', { tint: [.3, .2, .12] }); for (const [y, z] of [[.18, D + .18], [.36, D + .02]]) if (!lod) g.box(-W + .05, y - .02, z - .1, W - .05, y, z + .1);
    for (let k = 0; k < 9; k++) { const row = k > 4 ? 1 : 0, x = row ? -.75 + (k - 5) * .5 : -1 + k * .5, z = D + (row ? .42 : .2), y = row ? 0 : .18; g.layer('metal-paint', { tint: r.pick([[.03, .035, .04], [.35, .36, .37], [.02, .06, .04]] as RGB[]), rough: .7 }); g.push().move(x, y, z); g.lathe([[.075, 0], [.1, .24], [.108, .245]], lod ? 7 : 12); const c = r.pick(BLOOM), h = r.r(.4, .5), q = 1 + (lod ? 1 : 0); bush(g, 2, r, [0, h - .08, 0], [.075, .15, .075], { leaf: 0, n: 0, tints: [[.3, .42, .25]] }); leaves(g, r, lod ? 10 : 34, .11 * q, shell(r, [0, h - .07, 0], [.1, .16, .1], 2, .85, 1.2), STEM, .3, .7); blooms(g, r, lod ? 8 : 28, .037 * q, shell(r, [0, h + .03, 0], [.13, .1, .13], 2, .8, 1.2), [c, [c[0] * .75, c[1] * .75, c[2] * .75], [Math.min(1, c[0] * 1.2), Math.min(1, c[1] * 1.5 + .05), Math.min(1, c[2] * 1.5 + .05)]]); g.pop(); }
  } else if (v === 1) {
    const W = .47, D = .14, H = 2.92, blk = (): Geo => g.layer('metal-panel', { tint: [.045, .047, .05], rough: .7, metal: .4, dirt: .35 }); blk();
    if (lod === 2) { g.box(-W, 0, -D, W, H, D, 55); for (const s of [0, 1]) { g.push().rotY(s * PI); sheet(g, 'advert-2', -W + .035, H - 1.37, W - .035, H - .05, D + .015, .42, 'always'); g.pop(); } return; }
    g.mat('steel-galv'); bv(g, lod, -W + .03, 0, -D + .03, W - .03, .05, D - .03); blk(); bv(g, lod, -W, .05, -D, W, H, D, .02);
    for (const s of [0, 1]) { g.push().rotY(s * PI); g.glass([.012, .013, .014]); g.rect(-W + .025, .88, W - .025, H - .04, D + .001); sheet(g, 'advert-2', -W + .035, H - 1.37, W - .035, H - .05, D + .003, .42, 'always'); blk(); if (!lod) { for (const y of [.3, .55, .78]) g.box(-W + .02, y, D, W - .02, y + .006, D + .003, 28); } g.pop(); }
    // the side with the free phone: small screen, keypad, two sockets
    for (const s of [1, 3]) { g.push().rotY(s * PI / 2); g.mat('steel', { metal: .6, rough: .5 }); bv(g, lod, -.1, .98, W - .01, .1, 1.5, W + .012, .008); g.emit([.5, .75, 1], .22, 'always'); g.rect(-.075, 1.26, .075, 1.47, W + .0135); g.mat('black-plastic'); if (!lod) for (let k = 0; k < 12; k++) g.box(-.062 + (k % 3) * .044, 1.03 + (k / 3 | 0) * .044, W + .012, -.028 + (k % 3) * .044, 1.062 + (k / 3 | 0) * .044, W + .017, 23); g.emit([.75, .85, 1], .8, 'night'); g.rect(-D + .03, H - .1, D - .03, H - .085, W + .002); if (!lod) { g.layer('plain', { tint: [.6, .02, .02], rough: .4 }); g.push().move(0, .93, W).rotX(PI / 2).lathe([[.02, 0], [.02, .012], [.014, .018], [0, .018]], 14); g.pop(); } g.pop(); }
  } else {
    const blk = (): Geo => g.layer('metal-paint', { tint: [.035, .04, .05], rough: .75, dirt: .4 }); blk();
    if (lod === 2) { g.box(-.17, 0, -.12, .17, 1.62, .12, 55); sheet(g, 'parking-machine', -.15, 1.07, .15, 1.59, .135, .05, 'night'); g.push().move(0, 1.7, 0).rotX(.5); g.glass([.01, .015, .04]); g.box(-.2, 0, -.15, .2, .03, .15); g.pop(); return; }
    bv(g, lod, -.19, 0, -.14, .19, .04, .14, .008); bv(g, lod, -.165, .04, -.115, .165, .74, .115, .018); g.mat('steel-galv', { metal: .5 }); bv(g, lod, -.158, .74, -.108, .158, .755, .108, .002); blk(); bv(g, lod, -.17, .755, -.12, .17, 1.62, .12, .022);
    g.mat('grey-plastic'); bv(g, lod, -.15, .79, .118, .15, 1.59, .126, .004); sheet(g, 'parking-machine', -.146, 1.085, .146, 1.584, .1275, .05, 'night');
    g.mat('steel-galv'); g.cyl(0, 0, 1.62, 1.74, .025, .025, lod ? 6 : 12); g.push().move(0, 1.76, 0).rotX(.45); g.mat('grey-plastic'); bv(g, lod, -.2, -.02, -.15, .2, 0, .15, .006, true); g.glass([.01, .014, .04], .08); g.flat(-.19, -.14, .19, .14, .001); if (!lod) { g.mat('grey-plastic'); for (let k = 1; k < 5; k++) g.box(-.19 + k * .076, 0, -.14, -.188 + k * .076, .002, .14); } g.pop();
    if (!lod) { g.mat('steel', { metal: .7 }); g.push().move(.12, .4, .115).rotX(PI / 2); g.lathe([[.016, 0], [.016, .005], [0, .006]], 10); g.pop(); g.mat('black-rubber'); g.rect(-.14, .1, .14, .103, .1155); g.rect(-.14, .7, .14, .703, .1155); g.push().move(-.02, .3, .1165).rotZ(-.06); sheet(g, 'sticker-1', -.05, -.05, .05, .05, 0); g.pop(); }
  }
  void pr; foot(g, i0, .25, .5);
}
