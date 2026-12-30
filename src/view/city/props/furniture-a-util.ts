import type { Geo } from '../kit/geo';
import { K, ON, type MatName, type OnClass, type RGB } from '../kit/mats';
import { pr, prAspect } from '../kit/print';

/** Helpers shared by street furniture part A. Pure geometry. */
export type Lod = 0 | 1 | 2;
export type P2 = [number, number];
export type P3 = [number, number, number];
export const TAU = Math.PI * 2, Q = Math.PI / 2;

/** Pick by level of detail. */
export const L = <T>(lod: Lod, a: T, b: T, c: T): T => (lod === 0 ? a : lod === 1 ? b : c);
/** Sampled curve. */
export const path = (n: number, f: (t: number) => P3): P3[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));
/** Spiral of [across, up] points, radius r0 to r1 while the angle runs a0 to a1. */
export const spiral = (cx: number, cy: number, r0: number, r1: number, a0: number, a1: number, n: number): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = a0 + (a1 - a0) * t, r = r0 + (r1 - r0) * t; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
/** [across, up] points into the plane of a bracket that reaches out along +z. */
export const yz = (p: readonly P2[], x = 0): P3[] => p.map(([z, y]) => [x, y, z]);

/** Run `f` in a frame moved to (x, y, z), then turned about y, x, z. */
export const at = (g: Geo, x: number, y: number, z: number, f: () => void, ry = 0, rx = 0, rz = 0): void => { g.push().move(x, y, z); if (ry) g.rotY(ry); if (rx) g.rotX(rx); if (rz) g.rotZ(rz); f(); g.pop(); };
/** Frame whose y axis points towards +z (and z down): turned parts that face the viewer. */
export const facing = (g: Geo, x: number, y: number, z: number, f: () => void): void => at(g, x, y, z, f, 0, Q);
/** Turned shape. The average width stays the same whatever the number of sides, so levels of detail do not shrink. */
export const turn = (g: Geo, pts: readonly P2[], n: number, cx = 0, cz = 0, smooth = true): void => { const k = Math.PI / (n * Math.sin(Math.PI / n)); g.lathe(k < 1.006 ? pts : pts.map(([r, y]): P2 => [r * k, y]), n, cx, cz, smooth); };
/** Round bar along a path, same rule. */
export const pipe = (g: Geo, p: readonly P3[], r: number, n = 6): void => g.tube(p, r * Math.PI / (n * Math.sin(Math.PI / n)), n);
export const rod = (g: Geo, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, n = 6): void => pipe(g, [[x0, y0, z0], [x1, y1, z1]], r, n);
export const quad = (g: Geo, a: number, b: number, c: number, d: number): void => { g.tri(a, b, c); g.tri(a, c, d); };

/** Round face towards +z, domed by `dome`. */
export const disc = (g: Geo, x: number, y: number, z: number, r: number, n: number, dome = 0): void =>
  { const q = r * Math.sqrt(TAU / (n * Math.sin(TAU / n))); facing(g, x, y, z, () => g.lathe(dome ? [[q, 0], [q * .72, dome * .62], [0, dome]] : [[q, 0], [0, 0]], n)); };

/** Rounded rectangle outline, counter-clockwise. */
export const rr = (w: number, h: number, r: number, n = 3, cx = 0, cy = 0): P2[] => {
  const o: P2[] = [];
  for (let q = 0; q < 4; q++) { const sx = q === 0 || q === 3 ? 1 : -1, sy = q < 2 ? 1 : -1; for (let i = 0; i <= n; i++) { const a = (q + (n ? i / n : .5)) * Q; o.push([cx + sx * (w / 2 - r) + Math.cos(a) * r, cy + sy * (h / 2 - r) + Math.sin(a) * r]); } }
  return o;
};
/** Right-angled outline (counter-clockwise, may be concave) with its corners rounded by `r`. */
export const soften = (o: readonly P2[], r: number, n: number): P2[] => o.flatMap((p, i) => {
  const a = o[(i + o.length - 1) % o.length], b = o[(i + 1) % o.length], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), ua: P2 = [(a[0] - p[0]) / la, (a[1] - p[1]) / la], ub: P2 = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb];
  return Array.from({ length: n + 1 }, (_, k): P2 => { const t = (k / n) * Q, s = r * (1 - Math.sin(t)), c = r * (1 - Math.cos(t)); return [p[0] + ua[0] * s + ub[0] * c, p[1] + ua[1] * s + ub[1] * c]; });
});
/** Outline moved inwards by `d` (counter-clockwise, may be concave). */
export const inset = (o: readonly P2[], d: number): P2[] => o.map((p, i) => {
  const a = o[(i + o.length - 1) % o.length], b = o[(i + 1) % o.length], l0 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l1 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
  const n0: P2 = [-(p[1] - a[1]) / l0, (p[0] - a[0]) / l0], n1: P2 = [-(b[1] - p[1]) / l1, (b[0] - p[0]) / l1], k = d / Math.max(.3, 1 + n0[0] * n1[0] + n0[1] * n1[1]);
  return [p[0] + (n0[0] + n1[0]) * k, p[1] + (n0[1] + n1[1]) * k];
});
/** Flat convex face at depth z, towards +z or away. */
export const cap = (g: Geo, o: readonly P2[], z: number, front = true): void => { const p = o.map((q): P3 => [q[0], q[1], z]); g.poly(front ? p : p.reverse()); };
/** Skin between two outlines of the same length at depths za < zb, facing outwards. */
export const loft = (g: Geo, a: readonly P2[], za: number, b: readonly P2[], zb: number): void => {
  const n = a.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.poly([[a[i][0], a[i][1], za], [a[j][0], a[j][1], za], [b[j][0], b[j][1], zb], [b[i][0], b[i][1], zb]]); }
};
/** Flat border between an outline and its inset, towards +z. */
export const border = (g: Geo, o: readonly P2[], i: readonly P2[], z: number): void => loft(g, o, z, i, z);

/** Turned shape with flat sides: [half width, y] points from bottom to top. Four sides are square to the axes. */
export const facet = (g: Geo, pts: readonly P2[], n: number, turn = n === 4 ? .5 : .5): void => {
  const c = 1 / Math.cos(Math.PI / n), A = (k: number, r: number, y: number): P3 => { const a = ((k - turn) / n) * TAU; return [Math.sin(a) * r * c, y, Math.cos(a) * r * c]; };
  for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < n; k++) {
    const [r0, y0] = pts[i], [r1, y1] = pts[i + 1], p = [A(k, r0, y0), A(k + 1, r0, y0), A(k + 1, r1, y1), A(k, r1, y1)];
    g.poly(r0 < 1e-5 ? [p[0], p[2], p[3]] : r1 < 1e-5 ? [p[0], p[1], p[2]] : p);
  }
};
/** Fluted shaft: `n` grooves, `d` of the radius deep, on a taper. */
export const fluted = (g: Geo, y0: number, y1: number, r0: number, r1: number, n: number, d = .13): void => {
  const w = TAU / n, cut: P2[] = [[0, 1], [.24, 1], [.42, 1 - d], [.82, 1 - d]], ring: P2[] = [];
  for (let k = 0; k < n; k++) for (const [t, r] of cut) ring.push([(k + t) * w, r]);
  for (let i = 0; i < ring.length; i++) {
    const [a, ra] = ring[i], [b, rb] = ring[(i + 1) % ring.length], ax = Math.sin(a) * ra, az = Math.cos(a) * ra, bx = Math.sin(b) * rb, bz = Math.cos(b) * rb, nx = -(bz - az), nz = bx - ax;
    const u0 = a * r0, u1 = u0 + w * .2 * r0, o = (ra + rb) / 2 < .99 ? .8 : 1;
    quad(g, g.v(ax * r0, y0, az * r0, nx, 0, nz, u0, y0, o), g.v(bx * r0, y0, bz * r0, nx, 0, nz, u1, y0, o), g.v(bx * r1, y1, bz * r1, nx, 0, nz, u1, y1, o), g.v(ax * r1, y1, az * r1, nx, 0, nz, u0, y1, o));
  }
};
/** Curved plate standing `t` proud of a round column: a maintenance door, a label. Angles from +z towards +x. */
export const plateOn = (g: Geo, r: number, y0: number, y1: number, a0: number, a1: number, n: number, t = .004): void => {
  const R = r + t, P = (a: number, y: number, q: number): P3 => [Math.sin(a) * q, y, Math.cos(a) * q];
  for (let i = 0; i < n; i++) {
    const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n, V = (h: number, y: number): number => { const p = P(h, y, R); return g.v(p[0], p[1], p[2], Math.sin(h), 0, Math.cos(h), h * R, y); };
    quad(g, V(a, y0), V(b, y0), V(b, y1), V(a, y1));
    g.poly([P(a, y1, R), P(b, y1, R), P(b, y1, r), P(a, y1, r)]); g.poly([P(a, y0, r), P(b, y0, r), P(b, y0, R), P(a, y0, R)]);
  }
  g.poly([P(a0, y0, r), P(a0, y0, R), P(a0, y1, R), P(a0, y1, r)]); g.poly([P(a1, y0, R), P(a1, y0, r), P(a1, y1, r), P(a1, y1, R)]);
};

/** Round sticker from the print atlas wrapped on a pole at height y, facing angle a. */
export const sticker = (g: Geo, r: number, y: number, a: number, size: number, name = 'sticker-1'): void => {
  const u = pr(name), R = r + .0012, w = size / R / 2, n = 4, id: number[] = []; g.raw(K.PRINT, 90, 0, ON.always, [1, 1, 1]);
  for (let i = 0; i <= n; i++) { const t = i / n, h = a - w + 2 * w * t, s = Math.sin(h), c = Math.cos(h); for (const v of [0, 1]) id.push(g.v(s * R, y + (v - .5) * size, c * R, s, 0, c, u[0] + (u[2] - u[0]) * t, u[1] + (u[3] - u[1]) * v)); }
  for (let i = 0; i < n; i++) quad(g, id[i * 2], id[i * 2 + 2], id[i * 2 + 3], id[i * 2 + 1]);
};

/** Scale the tint of everything built since vertex `from` by `f(x, y, z)`: gradients in glowing glass, faded or splashed paint. */
export const wash = (g: Geo, from: number, f: (x: number, y: number, z: number) => number): void => {
  for (let i = from; i < g.nv; i++) { const k = Math.sqrt(Math.max(0, f(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]))); for (let c = 0; c < 3; c++) g.col[i * 4 + c] = Math.min(255, g.col[i * 4 + c] * k); }
};
/** Last step of every build: contact shade over the lowest `h` metres and darker undersides. */
export const settle = (g: Geo, h = .3, low = .42): void => {
  for (let i = 0; i < g.nv; i++) {
    if (g.mt[i * 4] >= 200) continue;
    const y = g.pos[i * 3 + 1], ny = g.nrm[i * 4 + 1] / 127; let a = h > 0 && y < h ? low + (1 - low) * Math.sqrt(Math.max(0, y / h)) : 1; if (ny < -.35) a *= 1 + .5 * ny;
    g.col[i * 4 + 3] = Math.round(g.col[i * 4 + 3] * a);
  }
};

/** Pane of glass lit from inside, brightest at (cu, cv) and dimmer towards the frame. Corners bottom left, bottom right, top right, top left seen from the front. Every `n` gives the same total light. */
export const pane = (g: Geo, c: readonly [P3, P3, P3, P3], col: RGB, power: number, n: number, cu = .5, cv = .42, edge = .16, on: OnClass = 'night'): void => {
  const k = (u: number, v: number): number => edge + (1 - edge) * Math.exp(-((u - cu) ** 2 + (v - cv) ** 2) * 7), mean = (m: number): number => { let s = 0, w = 0; for (let i = 0; i <= m; i++) for (let j = 0; j <= m; j++) { const q = (i % m ? 1 : .5) * (j % m ? 1 : .5); s += q * k(i / m, j / m); w += q; } return s / w; };
  const M = mean(12), fix = M / mean(n), P = (u: number, v: number): P3 => [0, 1, 2].map((a) => (c[0][a] * (1 - u) + c[1][a] * u) * (1 - v) + (c[3][a] * (1 - u) + c[2][a] * u) * v) as P3;
  const a = c[0], b = c[1], d = c[3], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2], nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
  const id: number[] = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const p = P(i / n, j / n), t = k(i / n, j / n) * fix; g.emit([col[0] * t, col[1] * t, col[2] * t], power, on); id.push(g.v(p[0], p[1], p[2], nx, ny, nz, i / n, j / n)); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * (n + 1) + i; quad(g, id[o], id[o + 1], id[o + n + 2], id[o + n + 1]); }
};

/** Lens colours by aspect number: red, amber, green, left arrow, red man, green man. */
const LENS: readonly RGB[] = [[1, .022, .012], [1, .32, .012], [.02, 1, .46], [.02, 1, .46], [1, .022, .012], [.02, 1, .46]];
/** Next surface is signal aspect `n`; the shader lights it from the instance's phase. */
export const lens = (g: Geo, n: number): Geo => g.raw(K.EMIT, 119, ON.inst, 0, LENS[n], 0, 0, n, 0);
/** Cut-away cowl over a lens that faces +z. */
export const hood = (g: Geo, x: number, y: number, z: number, r: number, len: number, n: number, thick = .004, half = 2.15): void => {
  const c0 = Math.cos(half), S = (i: number, R: number, inner: boolean): [number, number] => { const a = -half + (2 * half * i) / n, s = Math.sin(a), c = Math.cos(a), l = len * (.2 + .8 * Math.max(0, (c - c0) / (1 - c0))) , k = inner ? -1 : 1; return [g.v(x + s * R, y + c * R, z, s * k, c * k, 0, a * R, 0), g.v(x + s * R * .97, y + c * R * .97, z + l, s * k, c * k, 0, a * R, l, inner ? .7 : 1)]; };
  const rim: P3[][] = [], oa = Array.from({ length: n + 1 }, (_, i) => S(i, r, false)), ia = Array.from({ length: n + 1 }, (_, i) => S(i, r - thick, true));
  for (let i = 0; i < n; i++) { quad(g, oa[i][0], oa[i][1], oa[i + 1][1], oa[i + 1][0]); quad(g, ia[i][0], ia[i + 1][0], ia[i + 1][1], ia[i][1]); if (thick > .001) { const e = (j: number): P3 => [g.pos[j * 3], g.pos[j * 3 + 1], g.pos[j * 3 + 2]]; rim.push([e(oa[i][1]), e(ia[i][1]), e(ia[i + 1][1]), e(oa[i + 1][1])]); } }
  g.push(); g.m = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]); for (const p of rim) g.poly(p); g.pop();
};

/** Round post with a cap, a mortar collar and the fixings of `clips` heights. */
export const post = (g: Geo, lod: Lod, h: number, r: number, mat: MatName, clips: readonly number[] = []): void => {
  const n = L(lod, 14, 7, 4);
  if (lod === 0) { turn(g.mat('concrete', { tint: [.5, .5, .5] }), [[r + .075, 0], [r + .055, .007], [r, .012]], 12); }
  turn(g.mat(mat), lod === 2 ? [[r, 0], [r, h]] : [[r, 0], [r, .08], [r, .3], [r, h - .03]], n);
  if (lod < 2) turn(g.mat('black-plastic'), [[r, h - .034], [r + .004, h - .03], [r + .004, h - .004], [r * .7, h + .008], [0, h + .012]], n);
  if (lod === 0) for (const y of clips) turn(g.mat('steel-galv'), [[r, y - .013], [r + .003, y - .013], [r + .003, y + .013], [r, y + .013]], n);
};
/** Size of a print region as big as fits into w by h. */
export const fit = (name: string, w: number, h: number): P2 => { const a = prAspect(name), W = Math.min(w, h * a); return [W, W / a]; };
export interface PlateOpt { round?: boolean; /** Lit or catching the street light. */ glow?: number; x?: number; z?: number; /** Printed on the back too. */ both?: boolean; back?: MatName; on?: OnClass; corner?: number; rails?: boolean; pole?: number }
/** Sign from the print atlas, centred on (x, y), facing +z, on a metal plate with rails that clip to a pole behind. */
export const plate = (g: Geo, lod: Lod, name: string, y: number, w: number, h: number, o: PlateOpt = {}): void => {
  const { round = false, glow = .07, x = 0, pole = .038, z = pole + .032, both = false, back = 'iron-grey', on = 'night', corner = .025, rails = !both } = o, t = both ? .024 : .004, uv = pr(name);
  at(g, x, y, z, () => {
    g.mat(back);
    if (round) facing(g, 0, 0, 0, () => turn(g, lod === 2 ? [[0, -t], [w / 2, -t]] : [[0, -t], [w / 2, -t], [w / 2, 0], [0, 0]], L(lod, 32, 16, 8), 0, 0, false));
    else { const c = lod === 2 ? rr(w, h, 0, 0) : rr(w, h, corner, L(lod, 4, 2, 0)); if (!both) cap(g, c, -t, false); if (lod < 2) { loft(g, c, -t, c, 0); cap(g, c, 0); if (both) cap(g, c, -t, false); } }
    g.print(uv, -w / 2, -h / 2, w / 2, h / 2, .004, glow, on);
    if (both) at(g, 0, 0, -t, () => g.print(uv, -w / 2, -h / 2, w / 2, h / 2, .004, glow, on), Math.PI);
    if (rails && lod < 2) for (const k of h > .34 ? [-.27, .27] : [0]) { const l = round ? Math.sqrt(Math.max(0, .24 - k * k)) * w * .92 : w * .44; g.mat('steel-galv').box(-l, k * h - .017, -t - .02, l, k * h + .017, -t, 63 & ~16); }
  });
};
