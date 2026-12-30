import { F, type Geo } from '../kit/geo';
import type { RGB } from '../kit/mats';
import type { PropDef, PropLib } from '../kit/prop';
import { skin, type Skin } from '../walls/kit';
import { GILT, GREEN, GREEN2, PAINTS } from '../walls/parapets';

/** Lamps of the river: the dolphins on the embankment walls and the standards of each bridge, after street photographs. Fronts (+z) face the road. */
type Lod = 0 | 1 | 2; type P2 = readonly [number, number]; type P3 = readonly [number, number, number];
const WARM: RGB = [1, .72, .43], SOFT: RGB = [1, .82, .6], BLACK: Skin = { layer: 'metal-paint', tint: [.026, .027, .03], rough: .7, dirt: .3 }, IRON: Skin = { layer: 'metal-paint', tint: [.045, .05, .05], rough: .75, dirt: .45 };
const N = (l: Lod, a: number, b: number, c: number): number => (l === 0 ? a : l === 1 ? b : c);
/** Everything inside at another place, size and turn. */
const put = (g: Geo, x: number, y: number, z: number, f: () => void, turn = 0, size = 1): void => { g.push().move(x, y, z).rotY(turn); if (size !== 1) g.scale(size); f(); g.pop(); };

/** Tapered lantern on its own small foot: lit glass between thin bars under a bell roof with a finial. Foot at the origin, about 1.05 m tall. */
function lantern(g: Geo, lod: Lod, body: Skin, tip: Skin, sides: number, power: number, col: RGB = WARM): void {
  const n = N(lod, sides, sides, 4), top: P2[] = lod === 2 ? [[.25, .62], [.05, .92], [0, 1.0]] : [[.215, .60], [.25, .62], [.25, .655], [.2, .70], [.15, .79], [.07, .86], [.05, .91], [.05, .93]];
  if (lod < 2) skin(g, body).lathe([[.03, 0], [.05, .03], [.10, .05], [.135, .07]], n); g.emit(col, power, 'night').lathe([[.125, .07], [.21, .61]], n); skin(g, body).lathe(top, n);
  if (lod === 2) return; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); g.bar(s * .128, .07, c * .128, s * .213, .61, c * .213, .0095, 3); }
  skin(g, tip).lathe([[.02, .92], [.035, .95], [.02, .98], [.03, 1.01], [0, 1.07]], N(lod, 6, 4, 3));
}
/** Fluted or plain shaft with rings. */
const shaft = (g: Geo, lod: Lod, s: Skin, p: readonly P2[], n = 10): void => { skin(g, s).lathe(lod === 2 ? [p[0], p[p.length - 1]] : p, N(lod, n, Math.max(5, n >> 1), 4)); };

const westminster: PropDef = { variants: 1, far: [26, 70, 700], build(g, lod) {
  // the foot: a cluster of small turrets round the shaft, standing in the line of the parapet
  if (lod === 2) { skin(g, GREEN).box(-.26, 0, -.26, .26, 1.35, .26, F.all & ~F.ny); } else {
    skin(g, GREEN).lathe([[.40, 0], [.40, .16], [.31, .22], [.29, .3], [.27, 1.04], [.33, 1.10], [.33, 1.18], [.2, 1.26], [.13, 1.42]], 8); for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + (k * Math.PI) / 2, x = Math.sin(a) * .31, z = Math.cos(a) * .31; put(g, x, 0, z, () => { skin(g, GREEN2).lathe([[.10, .1], [.085, .2], [.075, 1.12], [.105, 1.17], [.105, 1.25], [.07, 1.31]], N(lod, 8, 6, 4)); skin(g, GREEN).lathe([[.07, 1.31], [.085, 1.36], [.05, 1.44], [.02, 1.48]], N(lod, 8, 5, 4)); skin(g, GILT).lathe([[.02, 1.48], [.032, 1.51], [0, 1.56]], N(lod, 6, 4, 3)); }); }
    if (!lod) { skin(g, GILT); for (const y of [1.14, .24]) g.lathe([[.334, y], [.342, y + .014], [.334, y + .028]], 8); }
  }
  shaft(g, lod, GREEN2, [[.115, 1.35], [.095, 1.5], [.085, 2.75], [.13, 2.82], [.10, 2.88], [.075, 2.98]], 8);
  // the bracket: a pointed frame round a gilt quatrefoil, one lantern on the crown and one on each arm
  const w = .62, y0 = 2.95, y1 = 3.72; skin(g, GREEN2); if (lod === 2) { g.box(-w, y1 - .12, -.04, w, y1, .04); g.box(-.05, y0, -.05, .05, y1 + .45, .05); } else {
    const side = (s: number): P3[] => [[0, y0, 0], [s * .12, y0 + .16, 0], [s * .22, y0 + .40, 0], [s * .40, y0 + .62, 0], [s * w, y1, 0]], up = (s: number): P3[] => [[s * w, y1, 0], [s * .34, y1 + .06, 0], [s * .12, y1 + .22, 0], [s * .03, y1 + .46, 0]]; for (const s of [-1, 1]) { g.tube(side(s), .042, N(lod, 6, 4, 3)); g.tube(up(s), .034, N(lod, 6, 4, 3)); g.box(s * w - .09, y1 - .03, -.09, s * w + .09, y1 + .02, .09); } g.box(-.08, y1 + .42, -.08, .08, y1 + .5, .08);
    skin(g, GILT); const q: P3[] = Array.from({ length: N(lod, 25, 9, 5) }, (_, i, ) => { const a = (i / N(lod, 24, 8, 4)) * Math.PI * 2; return [Math.cos(a) * .165, y0 + .55 + Math.sin(a) * .165, 0]; }); g.tube(q, .022, N(lod, 5, 3, 3)); if (!lod) for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; g.tube(Array.from({ length: 10 }, (_, i): P3 => { const b = (i / 9) * Math.PI * 2; return [Math.cos(a) * .065 + Math.cos(b) * .055, y0 + .55 + Math.sin(a) * .065 + Math.sin(b) * .055, 0]; }), .010, 4); }
    if (!lod) for (const s of [-1, 1]) for (let k = 1; k < 9; k++) { const u = k / 9; g.sphere(s * (.14 + u * .44), y0 + .12 + u * u * .28 + u * .32, 0, .021, 5); }
  }
  put(g, 0, y1 + .5, 0, () => lantern(g, lod, GREEN2, GILT, 8, 30)); for (const s of [-1, 1]) put(g, s * w, y1 + .02, 0, () => lantern(g, lod, GREEN2, GILT, 8, 30), 0, .94);
} };

/** Two dolphins head down round a lamp post: Vulliamy's lamps of 1870 on both embankments. Stands on its granite block. */
const dolphin: PropDef = { variants: 1, far: [22, 65, 700], build(g, lod) {
  if (lod === 2) { skin(g, BLACK).lathe([[.34, 0], [.26, .5], [.10, 1.0], [.06, 1.25], [.055, 2.5]], 5); } else {
    skin(g, BLACK).lathe([[.40, 0], [.40, .07], [.34, .11], [.30, .15], [.16, .24], [.13, .5], [.12, 1.05], [.085, 1.18], [.12, 1.24], [.075, 1.30], [.068, 1.4]], N(lod, 14, 8, 5));
    // each: a fat head on the plinth, a scaly body winding up the shaft, a tail fin at the top
    const n = N(lod, 26, 10, 5); for (const s of [0, Math.PI]) { const path: P3[] = [], thick: number[] = []; for (let i = 0; i <= n; i++) { const u = i / n, a = s + u * 4.6, r = .30 * (1 - u) ** .8 + .115, y = .17 + u * .98 + .10 * Math.sin(u * 3.1); path.push([Math.sin(a) * r, y, Math.cos(a) * r]); thick.push(.135 * (1 - u) ** .85 + .026); }
      limb(g, path, thick, N(lod, 10, 6, 3)); const h = path[0]; g.sphere(h[0] * 1.03, h[1] + .02, h[2] * 1.03, .165, N(lod, 10, 6, 4), .92); if (!lod) { put(g, h[0] * 1.45, h[1] - .02, h[2] * 1.45, () => { g.sphere(0, .05, .02, .085, 8, .6); g.sphere(0, -.06, .0, .07, 8, .5); }, s); for (const e of [-1, 1]) g.sphere(h[0] * 1.2 + Math.cos(s) * e * .1, h[1] + .1, h[2] * 1.2 - Math.sin(s) * e * .1, .035, 6); } const t = path[n]; for (const e of [-.7, 0, .7]) { const a = s + 4.6 + e, q: P3 = [Math.sin(a) * .22, t[1] + .16, Math.cos(a) * .22], c = [t[0], t[1] - .04, t[2]] as P3, k = [Math.cos(a) * .05, 0, -Math.sin(a) * .05]; g.poly([c, [q[0] + k[0], q[1], q[2] + k[2]], [q[0] - k[0], q[1] + .04, q[2] - k[2]]]); g.poly([c, [q[0] - k[0], q[1] + .04, q[2] - k[2]], [q[0] + k[0], q[1], q[2] + k[2]]]); } }
    if (!lod) { skin(g, BLACK); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; g.sphere(Math.sin(a) * .36, .12, Math.cos(a) * .36, .042, 5); } }
  }
  shaft(g, lod, BLACK, [[.068, 1.38], [.06, 1.6], [.072, 1.63], [.054, 1.68], [.048, 2.32], [.085, 2.37], [.085, 2.41], [.05, 2.46]], 10); if (lod < 2) { skin(g, BLACK).bar(-.27, 2.2, 0, .27, 2.2, 0, .016, 5); for (const s of [-1, 1]) g.sphere(s * .28, 2.2, 0, .028, 5); }
  // a white globe in an iron crown
  g.emit(WARM, 26, 'night').lathe(lod === 2 ? [[.06, 2.46], [.2, 2.7], [.1, 2.95]] : [[.075, 2.47], [.13, 2.51], [.185, 2.60], [.205, 2.71], [.19, 2.82], [.15, 2.9]], N(lod, 14, 8, 4)); skin(g, BLACK).lathe(lod === 2 ? [[.17, 2.88], [0, 3.12]] : [[.158, 2.88], [.175, 2.9], [.175, 2.94], [.12, 3.0], [.07, 3.05], [.04, 3.12], [.05, 3.15], [0, 3.22]], N(lod, 12, 7, 4)); if (!lod) for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; g.poly([[Math.sin(a - .16) * .175, 2.93, Math.cos(a - .16) * .175], [Math.sin(a + .16) * .175, 2.93, Math.cos(a + .16) * .175], [Math.sin(a) * .2, 3.03, Math.cos(a) * .2]]); g.poly([[Math.sin(a + .16) * .17, 2.93, Math.cos(a + .16) * .17], [Math.sin(a - .16) * .17, 2.93, Math.cos(a - .16) * .17], [Math.sin(a) * .195, 3.03, Math.cos(a) * .195]]); g.bar(Math.sin(a) * .085, 2.48, Math.cos(a) * .085, Math.sin(a) * .205, 2.68, Math.cos(a) * .205, .006, 3); }
} };
/** Round body along a path, with its own thickness at every point. */
function limb(g: Geo, p: readonly P3[], r: readonly number[], n: number): void {
  const m = p.length, rings: number[][] = []; let ux = 0, uy = 1, uz = 0, L = 0; for (let i = 0; i < m; i++) {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(m - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, tz = (b[2] - a[2]) / l; let d = ux * tx + uy * ty + uz * tz; if (!i && Math.abs(d) > .95) { ux = 1; uy = uz = 0; d = tx; } ux -= d * tx; uy -= d * ty; uz -= d * tz; const q = Math.hypot(ux, uy, uz) || 1; ux /= q; uy /= q; uz /= q; const wx = ty * uz - tz * uy, wy = tz * ux - tx * uz, wz = tx * uy - ty * ux; if (i) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]);
    const ring: number[] = []; for (let k = 0; k <= n; k++) { const t = (k / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), x = ux * c + wx * s, y = uy * c + wy * s, z = uz * c + wz * s; ring.push(g.v(p[i][0] + x * r[i], p[i][1] + y * r[i], p[i][2] + z * r[i], x, y, z, k * .06, L)); } rings.push(ring);
  }
  for (let i = 0; i + 1 < m; i++) for (let k = 0; k < n; k++) { const [a, b, c, d] = [rings[i][k], rings[i][k + 1], rings[i + 1][k + 1], rings[i + 1][k]]; g.tri(a, b, c); g.tri(a, c, d); }
}
/** A post on the parapet with three lanterns on a cross arm. */
const three = (body: Skin, tip: Skin, tall: number, arm: number): PropDef => ({ variants: 1, far: [24, 65, 650], build(g, lod) {
  if (lod < 2) { skin(g, body); g.bevel(-.17, 0, -.17, .17, .16, .17, .02); if (!lod) { skin(g, tip); for (const [x, z, t] of [[0, .17, 0], [0, -.17, Math.PI], [.17, 0, Math.PI / 2], [-.17, 0, -Math.PI / 2]] as const) put(g, x, .10, z, () => { g.prism([[-.10, 0], [.10, 0], [.12, .08], [.05, .13], [-.05, .13], [-.12, .08]], 0, .05); }, t); } }
  shaft(g, lod, body, [[.12, .14], [.13, .22], [.10, .32], [.085, .5], [.095, .54], [.075, .6], [.06, tall - .12], [.09, tall - .06], [.075, tall]], 8); skin(g, body); g.box(-arm, tall - .05, -.03, arm, tall + .025, .03); if (!lod) for (const s of [-1, 1]) g.tube([[0, tall - .42, 0], [s * arm * .45, tall - .30, 0], [s * arm * .8, tall - .06, 0]], .018, 5); put(g, 0, tall + .16, 0, () => lantern(g, lod, body, tip, 6, 26)); skin(g, body).lathe([[.05, tall], [.04, tall + .17]], N(lod, 8, 5, 3)); for (const s of [-1, 1]) put(g, s * arm, tall + .02, 0, () => lantern(g, lod, body, tip, 6, 26), 0, .92);
} });
/** Black standard with one or more lanterns, on the pavement or the parapet. */
const battersea: PropDef = { variants: 1, far: [24, 65, 650], build(g, lod) {
  shaft(g, lod, IRON, [[.17, 0], [.17, .1], [.12, .2], [.10, .7], [.13, .76], [.075, .86], [.06, 2.7], [.09, 2.76], [.055, 2.86], [.05, 3.1]], 10); put(g, 0, 3.08, 0, () => lantern(g, lod, IRON, IRON, 6, 26), 0, 1.05); skin(g, IRON); if (lod < 2) for (const s of [-1, 1]) { g.tube([[0, 2.42, 0], [s * .22, 2.40, 0], [s * .36, 2.52, 0], [s * .36, 2.6, 0]], .02, N(lod, 6, 4, 3)); } for (const s of [-1, 1]) put(g, s * .36, 2.58, 0, () => lantern(g, lod, IRON, IRON, 6, 22), 0, .72);
} };
/** Lambeth: a black and gold cage of a lamp on the pylon beside each pier. */
const lambeth: PropDef = { variants: 1, far: [24, 65, 650], build(g, lod) {
  skin(g, PAINTS.NAVY); g.box(-.2, 0, -.2, .2, .22, .2, F.all & ~F.ny); g.box(-.15, .22, -.15, .15, 1.9, .15, F.all & ~F.ny); if (lod < 2) { skin(g, PAINTS.ROSE); for (const [t] of [[0], [Math.PI / 2], [Math.PI], [-Math.PI / 2]] as const) put(g, 0, 0, 0, () => { for (const y of [.36, .86, 1.36]) g.box(-.085, y, .15, .085, y + .38, .162, F.pz); }, t); skin(g, GILT); g.box(-.17, 1.86, -.17, .17, 1.92, .17); g.box(-.215, .20, -.215, .215, .235, .215); }
  put(g, 0, 1.9, 0, () => lantern(g, lod, PAINTS.NAVY, GILT, 4, 34), Math.PI / 4, 1.35);
} };
/** Blackfriars: tall red standard in the footway, two bells on scrolled arms. */
const blackfriars: PropDef = { variants: 1, far: [30, 80, 700], build(g, lod) {
  const S = PAINTS.SCARLET; shaft(g, lod, S, [[.19, 0], [.19, .12], [.14, .22], [.13, 1.15], [.16, 1.2], [.085, 1.34], [.075, 4.4], [.10, 4.46], [.06, 4.54], [.05, 7.9], [.07, 7.95], [0, 8.15]], 10); skin(g, S); for (const s of [-1, 1]) { if (lod === 2) g.box(Math.min(0, s * 1.1), 7.72, -.03, Math.max(0, s * 1.1), 7.78, .03); else g.tube([[0, 7.1, 0], [s * .28, 7.52, 0], [s * .7, 7.78, 0], [s * 1.08, 7.72, 0], [s * 1.12, 7.6, 0]], .026, N(lod, 6, 4, 3)); put(g, s * 1.12, 7.18, 0, () => { g.emit(SOFT, 34, 'night').lathe([[0, 0], [.13, .05], [.17, .14]], N(lod, 10, 7, 4)); skin(g, S).lathe([[.21, .13], [.2, .17], [.11, .28], [.04, .34], [.03, .42]], N(lod, 10, 7, 4)); }); }
} };
/** Modern pole with a flat lantern on each side, as on Waterloo and London Bridge. */
const tall = (body: Skin, h: number, arms: 1 | 2): PropDef => ({ variants: 1, far: [30, 80, 700], build(g, lod) {
  shaft(g, lod, body, [[.12, 0], [.12, 1.5], [.085, 1.62], [.055, h]], 10); skin(g, body); for (const s of arms === 2 ? [-1, 1] : [1]) { g.tube([[0, h - .16, 0], [0, h - .02, s * .5], [0, h + .03, s * 1.0]], .03, N(lod, 6, 4, 3)); g.box(-.13, h - .01, s > 0 ? .85 : -1.6, .13, h + .07, s > 0 ? 1.6 : -.85); g.emit([1, .9, .75], 38, 'night').box(-.1, h - .018, s > 0 ? .98 : -1.5, .1, h - .01, s > 0 ? 1.5 : -.98, F.ny); }
} });
export const PROPS: PropLib = { 'lamp-westminster': westminster, 'lamp-dolphin': dolphin, 'lamp-southwark': three(PAINTS.TEAL, PAINTS.GOLD, 2.35, .52), 'lamp-battersea': battersea, 'lamp-lambeth': lambeth, 'lamp-blackfriars': blackfriars, 'lamp-chelsea': tall(PAINTS.WHITE, 6.6, 2), 'lamp-bridge': tall(BLACK, 9, 2), 'lamp-road': tall(BLACK, 9, 1) };
