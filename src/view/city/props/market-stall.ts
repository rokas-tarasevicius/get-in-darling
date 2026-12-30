import { F, type Geo } from '../kit/geo';
import type { RGB } from '../kit/mats';
import { pr, prAspect } from '../kit/print';
import type { PropLib } from '../kit/prop';
import { Rng } from '../kit/rng';

/**
 * A barrow of Berwick Street, Lower Marsh or Leather Lane: a frame of scaffold tube under striped cloth, crates tipped towards the customer, bowls for a pound,
 * bare bulbs for the winter afternoons. 2.8 m along the kerb, 1.8 m deep, the counter faces +z.
 */
type Lod = 0 | 1 | 2;
const W = 1.36, D = .84, up = F.all & ~F.ny;
interface Goods { col: readonly RGB[]; r: number; /** Longer than it is thick. */ long?: number; squash?: number; /** Leaves on top. */ green?: boolean }
const FRUIT: readonly Goods[] = [
  { col: [[.34, .022, .018], [.42, .06, .025], [.26, .015, .012]], r: .036 }, { col: [[.30, .36, .05], [.36, .40, .08]], r: .036 }, { col: [[.62, .21, .012], [.58, .17, .01]], r: .038 }, { col: [[.66, .47, .035], [.70, .52, .05]], r: .031, long: 1.25 },
  { col: [[.64, .43, .03], [.60, .38, .025]], r: .019, long: 4.6 }, { col: [[.055, .008, .03], [.07, .01, .04]], r: .013 }, { col: [[.46, .010, .012], [.54, .018, .015]], r: .017 }, { col: [[.20, .27, .05], [.24, .30, .07]], r: .014 }, { col: [[.50, .20, .07], [.56, .28, .08]], r: .040 }, { col: [[.24, .15, .035], [.28, .18, .04]], r: .062, long: 1.7, green: true }, { col: [[.045, .10, .018], [.07, .14, .03]], r: .11, long: 1.15 }, { col: [[.16, .035, .055], [.12, .02, .04]], r: .027 },
];
const VEG: readonly Goods[] = [
  { col: [[.48, .028, .015], [.54, .045, .02]], r: .033, squash: .82 }, { col: [[.50, .020, .012], [.62, .38, .02], [.10, .22, .02]], r: .040, squash: 1.1 }, { col: [[.60, .19, .015], [.56, .16, .012]], r: .015, long: 5.4 }, { col: [[.14, .22, .05], [.18, .26, .07]], r: .085 }, { col: [[.022, .008, .022], [.03, .01, .03]], r: .036, long: 2.6 }, { col: [[.26, .18, .09], [.30, .21, .11]], r: .034, long: 1.3 },
  { col: [[.40, .22, .07], [.36, .18, .05]], r: .034 }, { col: [[.05, .12, .03], [.07, .15, .04]], r: .055 }, { col: [[.55, .52, .42], [.60, .57, .48]], r: .024 }, { col: [[.09, .18, .03], [.12, .22, .05]], r: .022, long: 6 }, { col: [[.22, .02, .06], [.26, .03, .08]], r: .029, green: true }, { col: [[.62, .58, .48], [.55, .52, .44]], r: .075, squash: .8, green: true },
];
const BLOOMS: readonly RGB[] = [[.55, .03, .05], [.62, .56, .50], [.60, .40, .04], [.50, .12, .30], [.36, .10, .42], [.62, .26, .05], [.58, .42, .44], [.10, .10, .42]];

const cloth = (g: Geo, c: RGB): Geo => g.layer('plain', { tint: c, rough: .92, dirt: .35 });
/** One piece of fruit. From further off a box will do. */
function piece(g: Geo, lod: Lod, q: Goods, x: number, y: number, z: number, r: Rng): void {
  const c = r.pick(q.col), k = r.r(.88, 1.12), s = q.r * r.r(.9, 1.1); g.layer('plain', { tint: [c[0] * k, c[1] * k, c[2] * k], rough: .42, dirt: 0 }); if (q.long && q.long > 1.4) { const a = r.r(-.35, .35), l = s * q.long * .5; if (lod) { g.push().move(x, y, z).rotY(a); g.box(-l, -s, -s, l, s, s, up); g.pop(); return; } g.push().move(x, y, z).rotY(a).rotZ(Math.PI / 2); g.lathe([[0, -l], [s * .7, -l * .75], [s, 0], [s * .7, l * .75], [0, l]], 5); g.pop(); return; }
  if (lod) { g.box(x - s * .8, y - s, z - s * .8, x + s * .8, y + s * .7, z + s * .8, up); return; } const h = s * (q.squash ?? 1); g.lathe([[0, y - h], [s * .8, y - h * .55], [s, y + h * .05], [s * .72, y + h * .68], [0, y + h]], s > .05 ? 9 : 6, x, z);
}
/** A crate of w by d, tipped towards the customer, heaped with goods. */
function crate(g: Geo, lod: Lod, q: Goods, x: number, y: number, z: number, w: number, d: number, tip: number, r: Rng): void {
  g.push().move(x, y, z).rotX(tip); const h = .13; if (lod === 2) { const c = q.col[0]; g.layer('plain', { tint: c, rough: .6, dirt: .1 }); g.box(-w / 2, 0, -d / 2, w / 2, h + .03, d / 2, up); g.pop(); return; }
  const wood = r.chance(.55); if (wood) g.layer('plywood', { tint: [.95, .82, .62], dirt: .3 }); else g.layer('plain', { tint: r.pick([[.02, .10, .035], [.03, .03, .035], [.03, .05, .16]] as RGB[]), rough: .6, dirt: .3 });
  for (const s of [-1, 1]) { g.box(s * w / 2 - .012, 0, -d / 2, s * w / 2 + .012, h, d / 2); if (lod === 0) for (const v of [0, 1, 2]) g.box(-w / 2, v * .046 + .004, s * d / 2 - .007, w / 2, v * .046 + .038, s * d / 2 + .007); else g.box(-w / 2, 0, s * d / 2 - .008, w / 2, h, s * d / 2 + .008); }
  const c = q.col[0]; g.layer('plain', { tint: [c[0] * .4, c[1] * .4, c[2] * .4], rough: .9, dirt: .2 }); g.box(-w / 2 + .012, .01, -d / 2 + .01, w / 2 - .012, h - q.r * .7, d / 2 - .01, up);
  const px = Math.max(.03, q.r * (q.long && q.long > 1.4 ? q.long * .92 : 2.02)) * (lod ? 1.7 : 1), pz = Math.max(.03, q.r * 1.9) * (lod ? 1.7 : 1), nx = Math.max(1, Math.floor((w - .04) / px)), nz = Math.max(1, Math.floor((d - .03) / pz)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = (i + .5) / nx - .5, b = (j + .5) / nz - .5, heap = (1 - 3.2 * a * a) * (1 - 2.6 * b * b); piece(g, lod, q, a * (w - .05) + r.r(-.006, .006), h - q.r * .1 + heap * .045 + r.r(-.006, .006), b * (d - .04) + r.r(-.006, .006), r); }
  if (q.green && lod === 0) { g.layer('plain', { tint: [.05, .11, .02], rough: .7, dirt: 0 }); for (let i = 0; i < 26; i++) { const a = r.r(-.45, .45) * w, b = r.r(-.42, .42) * d, k = r.r(.03, .06); g.poly([[a - .008, h + .05, b], [a + .008, h + .05, b], [a + r.r(-.02, .02), h + .05 + k, b + r.r(-.02, .03)]]); } } g.pop();
}
/** A card with a price in felt pen. */
function card(g: Geo, x: number, y: number, z: number, w: number, r: Rng): void { const h = w * .72; g.push().move(x, y, z).rotX(-.25).rotY(r.r(-.12, .12)); g.layer('plain', { tint: r.pick([[.72, .70, .62], [.74, .62, .06], [.70, .24, .04], [.30, .62, .20]] as RGB[]), rough: .8, dirt: .15 }); g.box(-w / 2, 0, -.002, w / 2, h, .002, up); g.layer('plain', { tint: [.02, .02, .03], rough: .8 }); g.rect(-w * .34, h * .52, -w * .20, h * .86, .003); g.rect(-w * .12, h * .50, w * .30, h * .88, .003); g.layer('plain', { tint: [.42, .02, .02], rough: .8 }); g.rect(-w * .38, h * .18, w * .36, h * .26, .003); g.pop(); }

function frame(g: Geo, lod: Lod, kind: number, r: Rng): void {
  const eave = 2.12, ridge = 2.46, tube = (a: readonly [number, number, number], b: readonly [number, number, number], s = .02): void => g.bar(...a, ...b, s, lod === 0 ? 7 : 4); g.mat('steel-galv'); const x = W - .04, zb = -D + .05, zf = D - .06;
  for (const sx of [-1, 1]) { for (const z of [zb, zf]) { tube([sx * x, 0, z], [sx * x, eave, z]); if (lod === 0) g.box(sx * x - .05, 0, z - .05, sx * x + .05, .012, z + .05, up); } tube([sx * x, eave, zb], [sx * x, ridge, 0]); tube([sx * x, eave, zf], [sx * x, ridge, 0]); if (lod < 2) tube([sx * x, .52, zb], [sx * x, .52, zf], .016); } if (lod < 2) { tube([-x, eave, zb], [x, eave, zb]); tube([-x, eave, zf], [x, eave, zf]); tube([-x, ridge, 0], [x, ridge, 0]); }
  // the cloth: stripes from gutter to gutter, a scalloped valance, a sheet down the back
  const n = lod === 2 ? 6 : 14, X0 = -W - .1, w = (2 * W + .2) / n, out = .34, ZB = zb - .1, ZF = zf + out, cream: RGB = [.62, .59, .52]; for (let i = 0; i < n; i++) {
    const a = X0 + i * w, b = a + w, own = i % 2 === 0; if (own) { g.paint(true); cloth(g, [1, 1, 1]); } else cloth(g, kind === 3 ? [.05, .05, .055] : cream); const sag = (z: number): number => -.03 * Math.sin(Math.PI * Math.min(1, Math.abs(z) / D)), yf = eave - .10, yb = eave - .02;
    g.poly([[a, yf, ZF], [b, yf, ZF], [b, ridge + .03, 0], [a, ridge + .03, 0]]); g.poly([[b, yb, ZB], [a, yb, ZB], [a, ridge + .03, 0], [b, ridge + .03, 0]]); g.ao = .5; g.poly([[a, ridge + .022, 0], [b, ridge + .022, 0], [b, yf - .008 + sag(ZF), ZF], [a, yf - .008 + sag(ZF), ZF]]); g.poly([[b, ridge + .022, 0], [a, ridge + .022, 0], [a, yb - .008, ZB], [b, yb - .008, ZB]]); g.ao = 1;
    const v = yf - .2; if (lod < 2) { g.poly([[a, v + .05, ZF + .004], [(a + b) / 2, v, ZF + .004], [b, v + .05, ZF + .004], [b, yf, ZF], [a, yf, ZF]]); g.ao = .55; g.poly([[a, yf, ZF - .004], [b, yf, ZF - .004], [b, v + .05, ZF - .004], [(a + b) / 2, v, ZF - .004], [a, v + .05, ZF - .004]]); g.ao = 1; } else g.rect(a, v, b, yf, ZF); g.paint(false);
  }
  g.ao = .7; cloth(g, kind === 2 ? [.03, .07, .04] : [.05, .06, .08]); g.push().move(0, 0, zb - .03).rotY(Math.PI); g.rect(-W, .1, W, eave, 0); g.pop(); g.rect(-W, .1, W, eave, zb + .0, .5, .8); g.ao = 1;
  if (lod < 2) { g.mat('black-rubber'); for (let i = 0; i < 8; i++) { const a = -x + (2 * x * i) / 8, b = a + (2 * x) / 8; g.bar(a, 2.02 - (i % 2) * .02, zf + .03, b, 2.02 - ((i + 1) % 2) * .02, zf + .03, .005, 3); } } for (let i = 0; i < 5; i++) { const a = -W + .3 + i * ((2 * W - .6) / 4); g.emit([1, .64, .32], 8, 'night'); if (lod === 0) g.lathe([[0, 1.90], [.03, 1.93], [.028, 1.965], [.012, 1.995]], 8, a, zf + .03); else g.box(a - .025, 1.9, zf, a + .025, 1.98, zf + .05); }
  void r;
}

function stall(g: Geo, lod: Lod, v: number): void {
  const kind = v % 4, r = new Rng(v * 977 + 41); frame(g, lod, kind, r); const front = D - .02, skirt: RGB = [[.018, .075, .03], [.02, .07, .028], [.03, .03, .035], [.10, .012, .012]][kind] as unknown as RGB;
  if (kind < 2) {
    // a table like steps: the back row stands higher, every crate tips forward
    cloth(g, skirt); g.box(-W + .06, .02, -.28, W - .06, .50, front - .02, F.pz | F.px | F.nx); g.layer('plain', { tint: skirt, rough: 1, dirt: .3 }); g.poly([[-W + .06, .50, front - .02], [W - .06, .50, front - .02], [W - .06, .86, -.28], [-W + .06, .86, -.28]]); const all = kind ? VEG : FRUIT, cols = 5, cw = (2 * W - .16) / cols, tip = Math.atan2(.36, front + .26), at = Math.floor(r.f() * all.length); for (let row = 0; row < 3; row++) for (let i = 0; i < cols; i++) { const t = (row + .5) / 3, z = front - .04 - t * (front + .24), y = .50 + .36 * t + .015, q = all[(at + row * cols + i * 5) % all.length]; crate(g, lod, q, -W + .08 + cw * (i + .5), y, z, cw - .03, .34, tip, r); if (lod === 0 && r.chance(.8)) card(g, -W + .08 + cw * (i + .5) + r.r(-.1, .1), y + .13, z - .13, r.r(.13, .19), r); }
    // spares behind and beside
    if (lod < 2) for (let i = 0; i < 4; i++) crate(g, 1, all[(at + i * 3) % all.length], -W + .45 + i * .62, .02, -.55, .5, .36, 0, r); if (lod === 0) for (let i = 0; i < 9; i++) { const a = -W + .3 + i * .28, c = r.pick([[.03, .03, .035], [.45, .10, .02], [.05, .15, .30]] as RGB[]); g.layer('plain', { tint: c, rough: .5, dirt: .1 }); g.push().move(a, .9, -.30); g.lathe([[.05, 0], [.085, .055], [.078, .055], [.045, .008], [0, .008]], 9); const q = all[(at + i) % all.length]; if (!q.long) for (let k = 0; k < 6; k++) piece(g, 1, q, Math.cos(k) * .035, .06 + (k % 2) * .02, Math.sin(k) * .035, r); g.pop(); }
  } else if (kind === 2) {
    // buckets of flowers on three steps
    g.mat('timber'); for (let s = 0; s < 3; s++) g.box(-W + .06, s ? .30 * s - .02 : .0, front - .30 - s * .34, W - .06, .30 * s + .02, front + .02 - s * .34, up); for (let s = 0; s < 3; s++) for (let i = 0; i < 7; i++) {
      const x = -W + .22 + i * .385 + r.r(-.02, .02), z = front - .14 - s * .34, y = .30 * s + .02, h = r.r(.26, .32), c = BLOOMS[(i * 3 + s * 5) % BLOOMS.length], n = lod === 0 ? 46 : 14; if (lod === 2) { g.layer('plain', { tint: c, rough: .7, dirt: 0 }); g.box(x - .15, y + h - .04, z - .13, x + .15, y + h + .34, z + .13, up); continue; } // from afar a bucket is a patch of colour
      g.layer('plain', { tint: r.chance(.7) ? [.015, .016, .018] : [.30, .31, .32], rough: .5, dirt: .3 }); g.lathe([[.085, y], [.115, y + h], [.105, y + h], [0, y + h - .04]], lod === 0 ? 11 : 6, x, z);
      g.layer('plain', { tint: [.03, .075, .018], rough: .8, dirt: 0 }); g.lathe([[.09, y + h - .03], [.16, y + h + .2], [.10, y + h + .27], [0, y + h + .28]], 7, x, z);
      for (let k = 0; k < n; k++) { const a = r.r(0, 6.283), d = Math.sqrt(r.f()) * .165, b = y + h + .27 + r.r(-.05, .06) - d * .35, k2 = r.r(.7, 1.2), s2 = lod === 0 ? .024 : .045; g.layer('plain', { tint: [c[0] * k2, c[1] * k2, c[2] * k2], rough: .7, dirt: 0 }); const X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; g.lathe([[0, b - s2 * .6], [s2, b], [s2 * .55, b + s2 * .5], [0, b + s2 * .3]], lod === 0 ? 6 : 4, X, Z); } if (lod === 0 && r.chance(.45)) card(g, x, y + h * .45, z + .12, .11, r);
    }
  } else {
    // hot food: a steel counter, two great pans on burners, a board with what there is
    cloth(g, skirt); g.box(-W + .05, .02, -.2, W - .05, .86, front - .04, F.pz | F.px | F.nx); g.mat('steel'); g.bevel(-W + .02, .86, -.24, W - .02, .90, front, .008, true); for (const [x, c, c2] of [[-.62, [.58, .30, .03], [.40, .05, .02]], [.36, [.36, .07, .02], [.12, .20, .04]]] as [number, RGB, RGB][]) {
      g.mat('iron-black'); g.lathe([[.26, .90], [.30, .905], [.335, .985], [.325, .985], [.28, .925], [0, .925]], lod === 0 ? 24 : 10, x, .22); if (lod === 0) for (const s of [-1, 1]) g.tube([[x + s * .33, .97, .15], [x + s * .40, .99, .18], [x + s * .40, .99, .26], [x + s * .33, .97, .29]], .009, 5); g.layer('plain', { tint: c, rough: .55, dirt: .1 }); g.lathe([[.315, .955], [.18, .972], [0, .978]], lod === 0 ? 20 : 8, x, .22); if (lod < 2) for (let k = 0; k < (lod ? 14 : 64); k++) { const a = r.r(0, 6.283), d = Math.sqrt(r.f()) * .29, q = r.pick([c, c2, [.62, .56, .42]] as RGB[]), s = r.r(.010, .022); g.layer('plain', { tint: q, rough: .5, dirt: 0 }); g.box(x + Math.cos(a) * d - s, .968, .22 + Math.sin(a) * d - s * .7, x + Math.cos(a) * d + s, .978 + s, .22 + Math.sin(a) * d + s * .7, up); }
    }
    g.layer('plain', { tint: [.62, .61, .56], rough: .5, dirt: .1 }); if (lod < 2) for (let i = 0; i < 3; i++) g.lathe([[.045, .90], [.06, .90 + .11 + i * .03], [0, .91 + .11 + i * .03]], 9, 1.0 + (i % 2) * .13, .1 + i * .12); g.mat('timber-dark'); g.box(-1.22, 1.26, -D + .10, -.18, 1.98, -D + .13); const u = pr('menu-1'), a = prAspect('menu-1') || .7; g.print(u, -1.16, 1.30, -1.16 + .62 * a, 1.92, -D + .134, .15, 'night'); g.print(pr('menu-plain'), -.66, 1.30, -.24, 1.92, -D + .134, .15, 'night');
    if (lod < 2) { g.mat('steel-galv'); g.bar(-W + .1, 1.55, front - .02, W - .1, 1.55, front - .02, .008, 4); for (const x of [-.6, .4]) { g.mat('steel').lathe([[.10, 1.50], [.05, 1.60], [.012, 1.63]], 10, x, .22); g.emit([1, .42, .14], 5, 'always'); g.lathe([[0, 1.51], [.085, 1.505]], 9, x, .22); } }
  }
}

export const PROPS: PropLib = { 'market-stall': { variants: 4, far: [16, 45, 170], build: stall, paints: [[.42, .022, .02], [.02, .13, .05], [.03, .07, .24], [.48, .20, .02]] } };
