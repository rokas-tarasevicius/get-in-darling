/** Building sites and holes in the road. */
import type { Geo } from '../kit/geo';
import type { RGB } from '../kit/mats';
import { Rng } from '../kit/rng';
import { bv, clamp, disc, foot, limb, noise, PI, sheet, skin, sst, TAU, type Lod, type V2, type V3 } from './furniture-b-kit';

const AMBER: RGB = [1, .35, .02];

/** One 2.4 m bay of tube-and-fitting scaffold, three lifts of 2 m. 0 sheeted, 1 ladder bay with one loose sheet. */
export function scaffold(g: Geo, lod: Lod, v: number): void {
  const n = [7, 4, 3][lod], R = .0242, zi = -.5, zo = .52, i0 = g.nv, r = new Rng(80 + v), pole = (): Geo => g.mat('steel-galv', { dirt: .65, metal: .6 }), X = [.6, 1.8];
  pole(); for (const x of X) { g.bar(x, .02, zo, x, 7.15, zo, R, n); g.bar(x, .02, zi, x, 6.35, zi, R, n); }
  if (!lod) for (const x of X) for (const z of [zi, zo]) { g.mat('timber', { tint: [.75, .78, .85], dirt: .8 }); g.bevel(x - .24, 0, z - .11, x + .24, .038, z + .11, .006); g.mat('steel-galv'); g.bevel(x - .075, .038, z - .075, x + .075, .046, z + .075, .002); }
  for (const y of [2, 4, 6]) {
    if (lod === 2) { g.mat('timber', { tint: [.8, .82, .9] }); g.flat(0, zi, 2.4, zo, y + .07, false); g.rect(0, y + .06, 2.4, y + .3, zo - .02); pole(); g.rect(0, y + 1, 2.4, y + 1.05, zo); continue; }
    pole(); g.bar(0, y, zo - .05, 2.4, y, zo - .05, R, n); g.bar(0, y, zi + .05, 2.4, y, zi + .05, R, n); for (const x of [.1, .66, 1.26, 1.86]) g.bar(x, y + .05, -.63, x, y + .05, .55, R, n);
    for (const h of [.62, 1.08]) g.bar(0, y + h, zo - .05, 2.4, y + h, zo - .05, R, n);
    for (let k = 0; k < 4; k++) { const z = zi + .02 + k * .232, c = r.r(.75, 1.1), cut = r.r(.5, 1.9); for (const [a, b] of [[0, cut], [cut + .012, 2.4]]) { g.uo = r.r(0, 3); g.mat('timber', { tint: [.85 * c, .88 * c, .96 * c], dirt: .8 }); g.box(a, y + .075, z, b, y + .113, z + .222); g.uo = 0; } if (!lod) { g.mat('steel-galv'); g.box(cut - .03, y + .074, z - .001, cut + .04, y + .114, z + .223); } }
    g.mat('timber', { tint: [.85, .88, .95], dirt: .8 }); g.box(0, y + .115, zo - .09, 2.4, y + .32, zo - .055);
    if (!lod) for (const x of X) for (const [z, h] of [[zo, 0], [zo, .62], [zo, 1.08], [zi, 0]]) { g.mat('steel-galv', { tint: [.32, .32, .3] }); g.bevel(x - .04, y + h - .035, z - (z > 0 ? .085 : -.0), x + .04, y + h + .035, z + (z > 0 ? .0 : .085), .012); g.bar(x + .045, y + h - .02, z, x + .045, y + h + .03, z, .008, 5); }
  }
  if (lod < 2) { pole(); g.bar(.62, .25, zo + .05, 1.78, 1.92, zo + .05, R, n); g.bar(1.78, 2.2, zo - .1, .62, 3.9, zo - .1, R, n); }
  // sheeting, tied at the poles, bellied between them, dirty along the foot
  const sheetUp = (y0: number, y1: number, loose: number): void => {
    const nu = [24, 8, 2][lod], nv = [20, 6, 1][lod], at = (x: number, t: number, off = 0): V3 => {
      const y = y0 + (y1 - y0) * t, b = Math.abs(Math.sin((x - .6) / 1.2 * PI)), a = x / 2.4 * TAU, w = Math.sin(a), tie = Math.abs(((y - y0 + .5) % 1) - .5) * 2; // tied every metre at the poles: folds fan out from there
      return [x, y - (t === 1 ? .09 * b : 0) + (t === 0 ? .07 * b * loose + .05 * loose * w : 0), zo + .045 + off + b * (.04 + .1 * Math.sin(t * PI)) + (1 - b) * tie * .045 + b * .016 * Math.sin(a * 7 + y * 1.3) + b * .022 * noise(w * 2 + 5, y * 1.1, Math.cos(a) * 2, 7) + .03 * Math.sin(t * 7 + w * 2) * loose]; };
    for (const flip of lod === 2 ? [false] : [false, true]) skin(g, nu, nv, (i, j) => at(i / nu * 2.4, j / nv), { flip, crease: .1, paint: (p) => { const d = .7 + .3 * sst(0, 1.1, p[1] - y0) - .16 * Math.abs(noise(p[0] * 1.7, p[1] * .6, 3)); g.layer('plain', { tint: [.34 * d, .43 * d, .53 * d], rough: .75, dirt: .6 }); } });
    // blue hems with eyelets along every lift
    if (lod === 2) { g.layer('plain', { tint: [.05, .1, .2], rough: .7, dirt: .7 }); for (const y of [y0 + .02, (y0 + y1) / 2, y1 - .13]) g.rect(0, y, 2.4, y + .1, zo + .18); }
    if (lod < 2) for (let y = y0 + .06; y < y1; y += (y1 - y0 - .12) / Math.round((y1 - y0) / 1.7)) { const t = (y - y0) / (y1 - y0), h = .05 / (y1 - y0); g.layer('plain', { tint: [.05, .1, .2], rough: .7, dirt: .7 }); skin(g, nu, 1, (i, j) => at(i / nu * 2.4, clamp(t + (j ? h : -h), .001, .999), .006)); if (!lod) { g.mat('steel-galv'); for (let x = .15; x < 2.4; x += .3) { const p = at(x, clamp(t, .001, .999), .0075); disc(g, p[0], p[1], p[2] + .003, .013, 6); } } }
    if (!lod) for (const x of X) for (let y = y0 + .5; y < y1; y += 1) { g.mat('white-plastic'); g.box(x - .014, y - .014, zo + .02, x + .014, y + .014, zo + .1); }
  };
  if (v === 0) sheetUp(2.02, 7.1, .5); else sheetUp(4.05, 7.1, 1);
  if (v === 1 && lod < 2) for (const [y, s] of [[0, 1], [2.1, -1]]) { const x = 1.22, a = .17; g.push().move(x, y, s * .22).rotX(-a * s); g.mat('aluminium', { dirt: .5 }); for (const q of [-.19, .19]) g.bar(q, 0, 0, q, 3, 0, .021, n); for (let k = 1; k < 12; k++) g.bar(-.19, k * .25, 0, .19, k * .25, 0, .014, lod ? 3 : 6); g.pop(); }
  // foam and tape at head height, a caged lamp for people walking under
  for (const x of X) { if (lod === 2) { g.layer('plain', { tint: [.36, .24, .025], rough: .8, dirt: .6 }); g.rect(x - .05, .5, x + .05, 2, zo + .04); } else for (let k = 0; k < 6; k++) { g.layer('plain', { tint: k & 1 ? [.03, .03, .03] : [.7, .45, .02], rough: .8, dirt: .6 }); g.cyl(x, zo, .5 + k * .25, .75 + k * .25, .048, .048, lod ? 5 : 12, !lod || k === 5); } }
  g.emit([1, .82, .58], 7, 'night'); if (lod === 2) g.rect(1.12, 1.82, 1.28, 1.9, zo); else { g.push().move(1.2, 1.88, zo - .05); g.sphere(0, -.05, 0, .055, lod ? 6 : 10, 1.2); g.mat('black-plastic'); g.cyl(0, 0, 0, .09, .05, .035, 8); g.tube([[-.3, .1, 0], [-.1, .06, 0], [0, .1, 0], [.3, .1, 0]], .006, 4); g.pop(); }
  foot(g, i0, .3, .55);
}

/** Site hoarding, one 2.4 m bay: painted ply under layers of posters. */
export function hoarding(g: Geo, lod: Lod, v: number): void {
  const H = 2.44, i0 = g.nv, C: RGB = v ? [.42, .42, .4] : [.018, .042, .062];
  const ply = (k = 1): Geo => g.layer('wood-paint', { tint: [C[0] * k, C[1] * k, C[2] * k], rough: 1.3, dirt: .75 });
  if (lod === 2) { ply(); g.box(0, 0, -.03, 2.4, H, 0, 55); }
  else {
    for (const k of [0, 1]) { ply(k ? .94 : 1.04); g.uo = k * 1.7 + v; bv(g, lod, k * 1.2 + .002, .12, -.018, k * 1.2 + 1.198, H, 0, .003); g.uo = 0; }
    ply(.7); bv(g, lod, 0, 0, -.03, 2.4, .15, .02, .005); ply(.8); bv(g, lod, 0, H, -.06, 2.4, H + .045, .04, .006, true);
    if (!lod) { g.mat('steel-galv'); for (const x of [.03, 1.17, 1.23, 2.37]) for (let y = .3; y < H; y += .35) disc(g, x, y, .0015, .006, 5); }
    g.mat('timber', { tint: [.9, .92, 1], dirt: .6 }); for (const x of [.3, 1.2, 2.1]) g.box(x - .025, 0, -.12, x + .025, H, -.02, 55); for (const y of [.4, 1.25, 2.1]) g.box(0, y, -.07, 2.4, y + .1, -.02); for (const x of [.3, 2.1]) g.bar(x, 1.9, -.12, x, .05, -1.0, .035, 4);
  }
  // [name, centre x, centre y, height, turn]
  const P: readonly (readonly [string, number, number, number, number])[] = v
    ? [['poster-5', .42, 1.42, .86, .015], ['poster-5', 1.04, 1.4, .86, -.02], ['poster-6', 2.0, 1.5, .74, .03], ['poster-7', 1.96, .74, .62, -.04], ['graffiti-3', 1.5, .72, .7, .06], ['graffiti-1', .55, .62, .55, -.05], ['notice', 1.56, 1.92, .42, 0]]
    : [['poster-1', .36, 1.5, .98, -.012], ['poster-1', 1.0, 1.49, .98, .01], ['poster-2', 1.65, 1.53, .98, -.006], ['poster-3', 2.12, 1.42, .72, .05], ['poster-4', .3, .66, .62, .03], ['poster-8', .8, .68, .62, -.03], ['poster-4', 1.3, .67, .62, .01], ['poster-2', 1.86, .7, .66, -.05], ['graffiti-2', 1.5, .85, .8, .05]];
  P.forEach(([name, x, y, h, t], i) => { g.push().move(x, y, (lod === 2 ? .012 : .002) + i * (lod === 2 ? .004 : .0014)).rotZ(t); sheet(g, name, -1, -h / 2, 1, h / 2, 0, 0, 'always', [.9, .88, .84]); g.pop(); });
  // caged bulkhead lamp on the rail
  g.push().move(1.2, H - .1, 0); g.emit([1, .85, .62], 9, 'night'); if (lod === 2) g.rect(-.09, -.05, .09, .05, .08); else { g.mat('black-plastic'); bv(g, lod, -.12, -.075, 0, .12, .075, .03, .01, true); g.emit([1, .85, .62], 9, 'night'); g.push().scale(1.7, 1, 1).move(0, 0, .03); g.sphere(0, 0, 0, .052, lod ? 6 : 12); g.pop(); if (!lod) { g.mat('steel-galv'); for (const x of [-.05, 0, .05]) g.tube([[x, -.065, .03], [x, -.05, .085], [x, .05, .085], [x, .065, .03]], .003, 4); g.tube([[-.1, 0, .03], [-.08, 0, .09], [.08, 0, .09], [.1, 0, .03]], .003, 4); } } g.pop();
  foot(g, i0, .4, .5);
}

function lamp(g: Geo, lod: Lod, x: number, y: number, z: number): void {
  g.push().move(x, y, z); if (lod < 2) { g.layer('plain', { tint: [.65, .36, .02], rough: .5, dirt: .4 }); bv(g, lod, -.07, 0, -.045, .07, .13, .045, .01); g.mat('black-plastic'); bv(g, lod, -.02, -.05, -.02, .02, 0, .02, .004); }
  for (const s of [0, 1]) { g.push().rotY(s * PI).move(0, .21, 0).rotX(PI / 2); if (lod < 2) { g.mat('black-plastic'); g.lathe([[.098, -.01], [.102, .02], [.092, .035]], lod ? 8 : 20); } g.emit(AMBER, 10, 'warn'); g.lathe(lod === 2 ? [[.09, .03], [0, .05]] : [[.09, .03], [.075, .05], [0, .058]], lod === 2 ? 5 : lod ? 8 : 20); g.pop(); } g.pop();
}
function cone(g: Geo, lod: Lod, x: number, z: number, h = .75, tip = 0): void {
  const n = [20, 9, 4][lod], k = h / .75, or = (): Geo => g.mat('orange-plastic', { tint: [.72, .1, .012], dirt: .6 }); g.push().move(x, tip ? .19 * k : 0, z).rotZ(tip); g.push().scale(k);
  if (lod < 2) { g.mat('black-rubber'); bv(g, lod, -.19, 0, -.19, .19, .045, .19, .014, tip > 0); } or(); g.lathe(lod === 2 ? [[.17, 0], [.03, .75]] : [[.15, .045], [.148, .06], [.132, .075], [.03, .74], [.024, .75], [.018, .74]], n);
  const R = (y: number): number => .132 + (y - .075) * (.03 - .132) / .665 + .0025; g.layer('plain', { tint: [.72, .73, .72], rough: .35, dirt: .5 }); for (const [a, b] of lod === 2 ? [[.3, .55]] : [[.27, .42], [.5, .6]]) g.lathe([[R(a) + (lod === 2 ? .02 : 0), a], [R(b) + (lod === 2 ? .02 : 0), b]], n); g.pop(); g.pop();
}
/** Water-filled block of a red and white barrier line, 1 m long. */
function blockBarrier(g: Geo, lod: Lod, white: boolean): void {
  const k = lod === 2 ? .78 : 1; if (white) g.mat('white-plastic', { tint: [.7 * k, .7 * k, .68 * k], dirt: .6 }); else g.mat('red-plastic', { tint: [.55 * k, .02, .015], dirt: .6 });
  const o: V2[] = [[-.21, 0], [.21, 0], [.21, .16], [.12, .3], [.085, .78], [.06, .8], [-.06, .8], [-.085, .78], [-.12, .3], [-.21, .16]]; g.push().rotY(PI / 2); g.prism(lod === 2 ? [o[0], o[1], o[5], o[6]] : o, -.485, .485, true); g.pop(); if (lod === 2) return;
  if (!lod) { for (const s of [0, 1]) { g.push().rotY(s * PI); for (const x of [-.3, 0, .3]) { g.push().move(x, .32, .1165).rotX(-.075); g.bevel(-.09, 0, -.02, .09, .4, .012, .01, true); g.pop(); } g.pop(); } g.mat('black-plastic'); g.cyl(0, 0, .8, .815, .045, .04, 12); }
  g.mat('black-rubber'); for (const x of [-.32, .32]) g.box(x - .1, 0, -.215, x + .1, .05, .215, 51);
}
/** Plastic pedestrian barrier with reflective boards. */
function barrier(g: Geo, lod: Lod): void {
  const red = (): Geo => g.mat('red-plastic', { tint: [.6, .05, .015], dirt: .6 }); red(); if (lod === 2) { g.box(-.98, .75, -.02, .98, .95, .02, 55); g.box(-.98, .15, -.02, .98, .35, .02, 55); g.layer('plain', { tint: [.7, .7, .7], rough: .35 }); g.rect(-.5, .76, 0, .94, .035); return; }
  for (const x of [-.97, .93]) bv(g, lod, x, .06, -.022, x + .04, 1, .022, .008); for (const y of [.12, .36, .68, .96]) bv(g, lod, -.95, y, -.02, .95, y + .04, .02, .008, true); if (!lod) for (let k = 0; k < 13; k++) g.box(-.84 + k * .14, .4, -.012, -.824 + k * .14, .68, .012, 51);
  for (const [a, b] of [[.71, .95], [.17, .35]]) { red(); g.box(-.93, a, -.012, .93, b, .012); for (const s of [0, 1]) { g.push().rotY(s * PI); for (let k = 0; k < 6; k++) { g.layer('plain', { tint: k & 1 ? [.72, .72, .7] : [.55, .015, .012], rough: .3, dirt: .45 }); g.rect(-.92 + k * .307, a + .015, -.92 + (k + 1) * .307, b - .015, .0135); } g.pop(); } }
  g.mat('black-rubber'); for (const x of [-.7, .7]) bv(g, lod, x - .11, 0, -.3, x + .11, .07, .3, .015);
}
/** Broken stuff in a heap over a rectangle. */
function heap(g: Geo, lod: Lod, r: Rng, hx: number, hz: number, y: number, h: number, bits: number, earth: boolean): void {
  const nu = [18, 9, 4][lod], nv = [11, 6, 2][lod], s = r.i(1, 99), top = (x: number, z: number): number => y + h * (1 - (x / hx) ** 2) * (1 - (z / hz) ** 2) + (noise(x * 4, 0, z * 4, s) * .07 + noise(x * 9, 3, z * 9, s) * .035) * (Math.abs(x) < hx * .98 && Math.abs(z) < hz * .98 ? 1 : 0);
  g.layer('gravel', { tint: earth ? [.62, .48, .32] : [.95, .92, .86], dirt: .3 }); skin(g, nu, nv, (i, j) => { const x = (i / nu * 2 - 1) * hx, z = (1 - j / nv * 2) * hz; return [x, top(x, z), z]; }, { crease: .4 }); if (lod === 2) return;
  for (let k = 0; k < bits / (lod ? 4 : 1); k++) { const x = r.r(-.88, .88) * hx, z = r.r(-.85, .85) * hz, q = r.f(); g.push().move(x, top(x, z) - .015, z).rotY(r.r(0, TAU)).rotX(r.r(-.7, .7)).rotZ(r.r(-.5, .5));
    if (earth || q < .45) { const c = r.r(.5, 1); if (earth) g.layer('asphalt-old', { tint: [c, c, c] }); else g.layer('brick-red', { tint: [c * 1.1, c, c], dirt: .5 }); g.bevel(-.107, -.03, -.05, .107, .035, .05, .008, true); }
    else if (q < .7) { const c = r.r(.5, .72); g.layer('plain', { tint: [c, c * .98, c * .93], rough: .95, dirt: .5 }); const w = r.r(.08, .24); g.prism([[-w, -w * .5], [w * .7, -w * .7], [w, w * .3], [0, w * .7], [-w * .8, w * .5]], -.007, .007, true); }
    else if (q < .9) { { const c = r.r(.6, 1.1); g.mat('timber', { tint: [c, c, c * 1.1], dirt: .7 }); } const w = r.r(.2, .62); g.bevel(-w, 0, -.03, w, .04, .03, .004, true); } else { g.layer('concrete', { tint: [.9, .9, .9] }); g.sphere(0, 0, 0, r.r(.05, .11), 6, .7); } g.pop(); }
}
const signFrame = (g: Geo, lod: Lod, name: string, w: number, h: number, y: number): void => {
  g.push().rotX(-.12); g.mat('steel-galv', { dirt: .5 }); if (lod < 2) { for (const x of [-w * .42, w * .42]) { g.bar(x, 0, -.012, x, y + h * .4, -.012, .012, lod ? 4 : 7); g.bar(x, y * .9, -.02, x, .02, -.45, .01, lod ? 4 : 6); } g.bar(-w * .42, .12, -.012, w * .42, .12, -.012, .01, 5); }
  g.layer('plain', { tint: [.3, .31, .32], rough: .6, metal: .3 }); if (name === 'roadworks') g.prism([[-w * .47, y + .01], [w * .47, y + .01], [0, y + h * .96]], -.008, -.001, true); else g.box(-w / 2, y, -.008, w / 2, y + h, -.001); sheet(g, name, -w / 2, y, w / 2, y + h, lod === 2 ? .012 : .002); g.pop();
};
/** 0 red and white block line with lamps, 1 cones and the warning sign, 2 fenced hole. */
export function roadworks(g: Geo, lod: Lod, v: number): void {
  const i0 = g.nv, r = new Rng(700 + v);
  if (v === 0) { for (let k = 0; k < 4; k++) { g.push().move(-1.5 + k, 0, (k % 2) * .04).rotY(r.r(-.05, .05)); blockBarrier(g, lod, k % 2 === 1); g.pop(); } lamp(g, lod, -1.5, .82, 0); lamp(g, lod, 1.5, .82, .04); }
  else if (v === 1) { cone(g, lod, -1.25, .25); cone(g, lod, -.55, .05); cone(g, lod, .95, -.1); if (lod < 2) cone(g, lod, 1.4, .35, .75, 1.35); g.push().move(.2, 0, .1).rotY(.12); signFrame(g, lod, 'roadworks', .78, .7, .22); g.pop(); if (lod < 2) for (const x of [-.12, .5]) { g.layer('plain', { tint: [.24, .19, .13], rough: .95, dirt: .6 }); g.push().move(x, 0, -.28).rotY(.3); g.bevel(-.2, 0, -.13, .2, .12, .13, .05); g.pop(); } lamp(g, lod, -.55, .8, .05); }
  else {
    for (const [x, z, a] of [[0, .78, 0], [0, -.78, 0], [-1.05, 0, PI / 2], [1.05, 0, PI / 2]]) { if (lod === 2 && z < 0) continue; g.push().move(x, 0, z).rotY(a + r.r(-.04, .04)).scale(a ? .74 : 1, 1, 1); barrier(g, lod); g.pop(); }
    g.layer('gravel', { tint: [.12, .1, .08] }); g.flat(-.85, -.5, .55, .5, .008); if (lod < 2) { g.push().move(.55, 0, -.2); heap(g, lod, r, .38, .42, 0, .34, 26, true); g.pop(); g.mat('timber'); g.bar(.3, .05, .3, .62, 1.12, -.1, .017, 6); }
    lamp(g, lod, -.9, 1.05, .78); lamp(g, lod, .9, 1.05, .78); cone(g, lod, 1.5, .85); if (lod < 2) cone(g, lod, -1.5, .7); g.push().move(-.1, .0, .86); if (lod < 2) { g.push().move(0, .34, 0); sheet(g, 'road-closed', -.4, 0, .4, .42, .0); g.pop(); } g.pop();
  }
  foot(g, i0, .2, .55);
}

/** Six-yard builder's skip, sloped at both ends, heaped. */
export function skip(g: Geo, lod: Lod): void {
  const i0 = g.nv, r = new Rng(90), Z = .84, yel = (k = 1): Geo => g.layer('metal-paint', { tint: [.5 * k, .27 * k, .02 * k], rough: 1, dirt: .75 }), o: V2[] = [[-.92, .09], [.92, .09], [1.5, .82], [1.52, 1.2], [-1.52, 1.2], [-1.5, .82]];
  yel(); g.prism(o, -Z, Z, true); heap(g, lod, r, 1.46, Z - .05, 1.17, .3, 95, false);
  if (lod === 2) { g.emit(AMBER, 6, 'warn'); g.rect(-1.45, 1.22, -1.3, 1.36, Z); return; }
  yel(1.05); for (const s of [-1, 1]) { bv(g, lod, -1.55, 1.13, s * Z - .035, 1.55, 1.225, s * Z + .035, .012, true); bv(g, lod, s * 1.535 - .035, 1.13, -Z, s * 1.535 + .035, 1.225, Z, .012, true); }
  for (const s of [0, 1]) {
    g.push().rotY(s * PI); yel(.95); for (const x of [-.62, 0, .62]) bv(g, lod, x - .045, .12, Z - .01, x + .045, 1.13, Z + .04, .01); bv(g, lod, -.98, .09, Z - .01, .98, .17, Z + .03, .008, true);
    for (const x of [-.95, .95]) { yel(.9); bv(g, lod, x - .11, .74, Z - .01, x + .11, 1.0, Z + .018, .008, true); g.push().move(x, .87, Z).rotX(PI / 2); g.mat('steel-galv', { tint: [.25, .2, .16], dirt: .8 }); g.lathe([[.036, 0], [.036, .1], [.052, .1], [.052, .125], [0, .127]], lod ? 8 : 16); g.pop(); }
    // ends: ribs on the slope, reflective chevrons
    g.push().rotY(PI / 2); yel(.95); for (const x of [-.55, 0, .55]) g.poly([[x - .045, .12, .985], [x + .045, .12, .985], [x + .045, .82, 1.535], [x - .045, .82, 1.535]]); for (const q of [-1, 1]) for (let k = 0; k < 4; k++) { g.layer('plain', { tint: k & 1 ? [.7, .7, .68] : [.55, .015, .012], rough: .35, dirt: .55 }); const x = q * .74; g.push().move(0, .86, 1.5225).rotX(-.05); g.poly([[x - .07, k * .062, 0], [x + .07, k * .062 + (q > 0 ? .03 : -.03) * 0, 0], [x + .07, (k + 1) * .062, 0], [x - .07, (k + 1) * .062, 0]]); g.pop(); } g.pop();
    if (!lod) for (let k = 0; k < 26; k++) { g.layer('metal-paint', { tint: [.2, .085, .03], rough: 1.3, dirt: 1 }); const x = r.r(-1.25, 1.25), y = r.chance(.5) ? 1.13 : r.r(.35, 1.05), w = r.r(.004, .016), h = r.r(.05, .3); if (Math.abs(x) > .84 + (y - h - .09) * .72) continue; g.poly([[x - w * .3, y - h, Z + .0015], [x + w * .3, y - h, Z + .0015], [x + w, y, Z + .0015], [x - w * r.r(.5, 1), y - r.r(0, .01), Z + .0015]]); }
    g.push().move(.3, .62, Z + .002).rotZ(.04); sheet(g, 'graffiti-4', -.3, -.24, .3, .24, 0); g.pop(); g.pop();
  }
  if (!lod) { g.mat('timber', { tint: [.85, .85, .92], dirt: .7 }); for (const [x, z, a, b, l] of [[-.6, .1, .5, .3, 1.1], [.4, -.3, 2.3, .42, 1.3], [.1, .3, 1.2, .25, .9]]) { g.push().move(x, 1.3, z).rotY(a).rotZ(b); g.bevel(-l * .4, 0, -.05, l * .6, .035, .05, .004, true); g.pop(); } g.push().move(.75, 1.36, .25).rotY(.7).rotZ(.12); g.layer('plain', { tint: [.13, .15, .17], rough: 1, dirt: .8 }); limb(g, [[-.6, 0, 0, .1], [0, .03, 0, .095], [.6, -.02, 0, .1]], 12, 2, false); g.pop(); }
  for (const s of [-1, 1]) lamp(g, lod, s * 1.42, 1.25, Z);
  foot(g, i0, .35, .45);
}
