import { F, type Geo } from '../kit/geo';
import { pr, prAspect } from '../kit/print';
import { hyp, Rng } from '../kit/rng';
import { wall } from './bridges';
import { bays, extrude, legs, m, on, skin, stand, turned, type Lod, type Site, type Skin } from './kit';
import type { Run } from './runs';

/** Walls with a face of their own, copied from photographs of the place. */

const COPE: Skin = m('stone-smooth', .74, .71, .64, .75), GROUT: Skin = m('concrete', .30, .31, .29, .5);

/** The National Covid Memorial Wall: the wall of St Thomas' Hospital along the river path, with a red heart painted by hand for everybody who died. Photographs of May 2022. */
const LINE: readonly (readonly [z: number, x: number])[] = [[414, 589], [462, 584.7], [512, 580], [642, 567.9], [768, 555.8], [809.7, 551.8], [859, 547.1]];
const onLine = (x: number, z: number): boolean => { for (let i = 1; i < LINE.length; i++) { const [a, p] = LINE[i - 1], [b, q] = LINE[i]; if (z >= a - 1 && z <= b + 1) return Math.abs(x - (p + ((q - p) * (z - a)) / (b - a))) < 2; } return false; };
const RENDER: Skin = m('stone-smooth', .84, .76, .67, .8), SOCLE: Skin = m('stone-smooth', .50, .47, .41, 1);
const HIGH = 2.3;
export function memorial(site: Site, r0: Run): boolean {
  const k = r0.x.length >> 1; if (!onLine(r0.x[k], r0.z[k])) return false;
  const i = Math.min(r0.x.length - 2, k), r = r0.z[i + 1] < r0.z[i] ? turned(r0) : r0; // the river is to the west, and the face looks at it
  for (const l of legs(r)) for (const [u, v] of bays(l, 5.6)) { const A = on(r, u), B = on(r, v), y0 = A.hi - 1.1, y1 = B.hi - 1.1; stand(site, r, u, v, y0, y1, Math.max(y0, y1) + HIGH + .2, (g, lod, w) => hearts(g, lod, w, r.thick || .32, Math.round(A.z * 7)), .1); }
  return true;
}
function hearts(g: Geo, lod: Lod, w: number, T: number, seed: number): void {
  const far = lod === 2, base: Skin = lod ? { ...RENDER, tint: far ? [.86, .50, .44] : [.90, .72, .65] } : RENDER;
  skin(g, SOCLE); g.box(0, -.45, -T - .05, w, .34, .09, F.pz | F.nz | F.py); skin(g, base); g.box(0, .34, -T, w, 1.36, .05, F.pz | F.nz); g.box(0, 1.36, -T, w, HIGH - .16, 0, F.pz | F.nz);
  skin(g, COPE); if (!far) extrude(g, [[.05, 1.30], [.10, 1.35], [.10, 1.40], [0, 1.47], [-.02, 1.47], [-.02, 1.30]], 0, w); extrude(g, far ? [[.07, HIGH - .16], [.07, HIGH], [-T - .07, HIGH], [-T - .07, HIGH - .16]] : [[0, HIGH - .22], [.05, HIGH - .17], [.09, HIGH - .15], [.10, HIGH - .06], [-T / 2, HIGH + .03], [-T - .10, HIGH - .06], [-T - .09, HIGH - .15], [-T, HIGH - .22]], 0, w);
  if (!far) { skin(g, base); g.box(0, -.45, -T - .06, .92, HIGH + .16, .14, F.all & ~F.ny); } // a slab of stone in every bay, a little taller than the wall
  if (far) return; const q = new Rng(seed), n = Math.round(w * (lod ? 34 : 150)), k = lod ? 1.7 : 1, S: [number, number][] = [[0, -1.05], [.62, -.38], [.95, .28], [.78, .78], [.36, .86], [0, .42], [-.36, .86], [-.78, .78], [-.95, .28], [-.62, -.38]], few: [number, number][] = [[0, -1.05], [.95, .3], [.5, .88], [0, .45], [-.5, .88], [-.95, .3]];
  for (let i = 0; i < n; i++) {
    if (i % 23 === 0) { const old = q.f(); /* fresh paint is scarlet, the first spring's has gone pink */ g.layer('plain', { tint: old < .42 ? [.60, .15, .14] : old < .75 ? [.50, .045, .045] : [.70, .27, .25], rough: .75, dirt: .3 }); }
    const slab = q.f() < .1, up = q.f() < .52, x = slab ? q.r(.08, .84) : q.r(1, w - .06), s = q.r(.030, .055) * (q.f() < .08 ? 1.5 : 1) * k, y = slab ? q.r(.4, HIGH) : up ? q.r(1.54, HIGH - .3) : .42 + .82 * Math.sqrt(q.f()), z = (slab ? .14 : up ? 0 : .05) + .004, a = q.r(-.16, .16), c = Math.cos(a) * s, d = Math.sin(a) * s, fine = !lod && s > .047, P = fine ? S : few, id = P.map(([p, h]) => g.v(x + p * c - h * d, y + p * d + h * c, z, 0, 0, 1, p, h));
    const notch = fine ? 5 : 3; for (let j = 0; j < P.length; j++) { const e = (j + 1) % P.length; if (j !== notch && e !== notch) g.tri(id[notch], id[j], id[e]); }
  }
}

/** The underpass at Blackfriars: pale green tiles as big as a tea tray, streaked with lime, and a lamp in a white steel frame every two metres, low down where the headlights are. June 2025. */
const inBlackfriars = (x: number, z: number): boolean => x > 1660 && x < 1775 && z < -828 && z > -850;
const TILE: Skin = { layer: 'stone-smooth', tint: [.66, .70, .645], dirt: .7, rough: .55 }, FRAME: Skin = m('metal-paint', .74, .75, .76, .35, .6);
export function blackfriars(site: Site, r0: Run): boolean {
  const k = Math.min(r0.x.length - 2, r0.x.length >> 1), x = r0.x[k], z = r0.z[k]; if (!inBlackfriars(x, z)) return false;
  const L = hyp(r0.x[k + 1] - x, r0.z[k + 1] - z) || 1, look = (d: number): number => site.at((x + r0.x[k + 1]) / 2 - ((r0.z[k + 1] - z) / L) * d, (z + r0.z[k + 1]) / 2 + ((r0.x[k + 1] - x) / L) * d)?.y ?? 99, r = look(2) <= look(-2.3) ? r0 : turned(r0);
  for (const l of legs(r)) bays(l, 4.5).forEach(([u, v], i) => { const A = on(r, u), B = on(r, v), H = Math.max(3.65, A.hi - A.lo); stand(site, r, u, v, A.lo, B.lo, A.lo + H, (g, lod, w) => {
    const T = r.thick || .32; skin(g, lod ? { ...TILE, tint: [.62, .66, .605] } : GROUT); g.box(0, -.4, -T, w, H, 0, F.pz | F.nz); skin(g, m('concrete', .8, .8, .77, .5)); extrude(g, [[.05, H], [.05, H + .12], [-T - .05, H + .12], [-T - .05, H]], 0, w); extrude(g, [[0, -.05], [.26, -.05], [.26, .14], [.22, .18], [0, .18]], 0, w);
    const cols = Math.max(1, Math.round(w / .75)), cw = w / cols, ys = [.20, .5, 1.22, 1.94, 2.66, 3.38, 4.1, 4.82].filter((y) => y < H - .2); ys.push(H - .02); const q = new Rng(Math.round(A.x * 3 + A.z)), lamp = (x: number): boolean => cols > 1 && x % 3 < 2 && Math.floor(x / 3) * 3 + 1 < cols;
    if (!lod) for (let y = 0; y + 1 < ys.length; y++) for (let c = 0; c < cols; c++) { if (y === 1 && lamp(c)) continue; const t = q.r(.9, 1.08), warm = q.r(.97, 1.05); skin(g, { ...TILE, tint: [TILE.tint[0] * t * warm, TILE.tint[1] * t, TILE.tint[2] * t] }); g.rect(c * cw + .006, ys[y] + .006, (c + 1) * cw - .006, ys[y + 1] - .006, .012); }
    if (lod < 2) for (let c = 0; c + 1 < cols; c += 3) { const a = c * cw + .02, b = (c + 2) * cw - .02; skin(g, FRAME); g.box(a, .54, 0, b, 1.02, .035, F.all & ~F.nz); g.layer('plain', { tint: [1.3, 1.24, 1.2], rough: .5, dirt: 0 }); g.rect(a + .13, .69, b - .13, .87, .037); g.emit([1, .93, .90], 60, 'always'); g.rect(a + .13, .75, b - .13, .81, .039); if (!lod) { skin(g, TILE); g.rect(a - .01, 1.03, b + .01, 1.21, .012); } } else { g.emit([1, .93, .90], 14, 'always'); g.rect(.4, .7, w - .8, .86, .03); }
    if (!lod) { g.layer('plain', { tint: [.60, .62, .58], rough: .9, dirt: .2 }); for (let j = 0; j < 3; j++) { const x = Math.round(q.r(0, cols)) * cw, h = q.r(.03, .10), top = H - .05; g.poly([[x - h * .4, top - q.r(.8, 2.2), .016], [x + h * .4, top - q.r(.8, 2.2), .016], [x + h, top, .016], [x - h, top, .016]]); } }
  }); if (i % 2 === 0) { const c = on(r, (u + v) / 2), w = hyp(B.x - A.x, B.z - A.z) || 1; site.lamps.push({ x: c.x - ((B.z - A.z) / w) * .45, y: c.lo + .85, z: c.z + ((B.x - A.x) / w) * .45, height: 1.6, kelvin: 4300, power: 1.2 }); } });
  return true;
}

/** The east ramp at Hyde Park Corner: since its rebuilding for advertisements both walls are sheets of polished steel, cut along slanting lines, and a screen as wide as the road hangs over the mouth. April 2026. */
export const inSteel = (x: number, z: number): boolean => x > -1482 && x < -1385 && z > 38 && z < 122;
const SEAM: Skin = m('metal-paint', .06, .06, .065, .4, .8);
/** Between two heights that may differ from end to end. */
export function steel(g: Geo, lod: Lod, w: number, y0: number, y1: number, top0: number, top1: number, seed: number): void {
  const q = new Rng(seed), rows = 5; skin(g, SEAM); wall(g, w, y0, top0, y1, top1, 0, .7, 1);
  if (lod === 2) { g.layer('metal-panel', { tint: [.55, .55, .56], rough: .5, metal: .7, dirt: .15 }); wall(g, w, y0, top0, y1, top1, .02, .7, 1); return; }
  const at = (u: number, f: number): number => { const a = y0 + (y1 - y0) * u, b = top0 + (top1 - top0) * u; return a + (b - a) * f; };
  for (let i = 0; i < rows; i++) { const a = q.r(.2, .8), b = Math.min(.95, Math.max(.05, a + q.r(-.35, .35))), f0 = i / rows, f1 = (i + 1) / rows, e = .006;
    for (const [p0, p1, s0, s1] of [[0, a, 0, b], [a, 1, b, 1]]) { const t = q.r(.44, .66), h = q.r(-.012, .014), c = q.f(); g.layer('metal-panel', { tint: [t * (.99 + .06 * c), t * .985, t * (1.03 - .05 * c)], rough: .42, metal: .7, dirt: .12 }); const P = (u: number, f: number, z: number, dx: number, dy: number): [number, number, number] => [u * w + dx, at(u, f) + dy, z]; g.poly([P(p0, f0, .02, e, e), P(p1, f0, .02 + h, -e, e), P(s1, f1, .02, -e, -e), P(s0, f1, .02 + h * .5, e, -e)]); }
  }
}
/** The screen over the mouth, in the frame of the beam: lilac light and a row of pictures. */
export function screen(g: Geo, lod: Lod, w: number, y: number, from: number): void {
  skin(g, SEAM); g.box(0, y, 0, w, y + 1.62, .42, F.all & ~F.nz); g.emit([.70, .60, 1], 3.2, 'always'); g.rect(.0, y + .08, w, y + 1.54, .425); if (lod === 2) return;
  const h = 1.2, a = h * (prAspect('advert-1') || .68), n = Math.floor(w / (a + .34)); for (let k = 0; k < n; k++) { const x = ((k + .5) * w) / n - a / 2; g.print(pr(`advert-${((Math.floor(from / 4) + k) % 4) + 1}`), x, y + .21, x + a, y + .21 + h, .43, 1.6, 'always'); }
}
