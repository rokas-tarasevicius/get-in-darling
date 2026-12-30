/** Shapes shared by the furniture-b props. Pure geometry: no DOM, no three.js. */
import { F, type Geo } from '../kit/geo';
import type { OnClass, RGB } from '../kit/mats';
import { pr, prAspect } from '../kit/print';
import { hash, type Rng } from '../kit/rng';

export type V2 = readonly [number, number];
export type V3 = readonly [number, number, number];
export type V4 = readonly [number, number, number, number];
export type V5 = readonly [number, number, number, number, number];
export type Lod = 0 | 1 | 2;
export const PI = Math.PI, TAU = PI * 2;
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
export const sst = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const dist = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const unit = (n: readonly number[]): V3 => { const l = Math.hypot(n[0], n[1], n[2]) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };

/** Smooth value noise, -1 to 1. */
export function noise(x: number, y: number, z: number, seed = 0): number {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = (t: number): number => t * t * (3 - 2 * t), u = s(x - X), v = s(y - Y), w = s(z - Z);
  const h = (i: number, j: number, k: number): number => hash(X + i + seed * 57, Y + j, Z + k);
  return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v), lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v), w) * 2 - 1;
}

/** Catmull-Rom through tuples of any length, `sub` steps per span. */
export function spline(p: readonly (readonly number[])[], sub: number): number[][] {
  const n = p.length, o: number[][] = []; if (sub < 2 || n < 3) return p.map((q) => [...q]);
  for (let i = 0; i + 1 < n; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n - 1, i + 2)];
    for (let k = 0; k < sub; k++) { const t = k / sub, t2 = t * t, t3 = t2 * t; o.push(b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); }
  }
  o.push([...p[n - 1]]); return o;
}

export interface SkinOpt { /** Joins the last column to the first. */ wrap?: boolean; /** 0 smooth, 1 flat facets. */ crease?: number; flip?: boolean; ao?: (p: V3, i: number, j: number) => number; /** Set the material before each vertex. */ paint?: (p: V3, i: number, j: number) => void }
/** Skin over a grid of points. Seen from outside, i runs to the right and j upwards. */
export function skin(g: Geo, nu: number, nv: number, f: (i: number, j: number) => V3, o: SkinOpt = {}): void {
  const W = nu + 1, P: V3[] = [], N: number[][] = [], T: V3[] = [], FN: number[][] = [], U = [0], V = [0], mid = nv >> 1, c = o.crease ?? 0;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(o.wrap && i === nu ? P[j * W] : f(i, j)); N.push([0, 0, 0]); }
  for (let i = 1; i <= nu; i++) U.push(U[i - 1] + dist(P[mid * W + i - 1], P[mid * W + i]));
  for (let j = 1; j <= nv; j++) V.push(V[j - 1] + dist(P[(j - 1) * W], P[j * W]));
  const add = (a: number, b: number, d: number): void => {
    if (o.flip) [b, d] = [d, b];
    const A = P[a], B = P[b], D = P[d], ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = D[0] - A[0], wy = D[1] - A[1], wz = D[2] - A[2], n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
    if (Math.hypot(n[0], n[1], n[2]) < 1e-10) return; T.push([a, b, d]); FN.push(n); for (const q of [a, b, d]) for (let k = 0; k < 3; k++) N[q][k] += n[k];
  };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = a + 1, d = a + W, e = d + 1; if ((i + j) & 1) { add(a, b, e); add(a, e, d); } else { add(a, b, d); add(b, e, d); } }
  const join = (ids: number[]): void => { const s = [0, 0, 0]; for (const q of ids) for (let k = 0; k < 3; k++) s[k] += N[q][k]; for (const q of ids) N[q] = s; };
  if (o.wrap) for (let j = 0; j <= nv; j++) join([j * W, j * W + nu]);
  for (const j of [0, nv]) if (dist(P[j * W], P[j * W + 1]) < 1e-6) join(Array.from({ length: W }, (_, i) => j * W + i));
  const put = (q: number, n: readonly number[]): number => { const i = q % W, j = (q - i) / W, p = P[q]; o.paint?.(p, i, j); return g.v(p[0], p[1], p[2], n[0], n[1], n[2], U[i], V[j], o.ao ? o.ao(p, i, j) : g.ao); };
  if (!c) { const id = P.map((_, q) => put(q, N[q])); for (const t of T) g.tri(id[t[0]], id[t[1]], id[t[2]]); }
  else T.forEach((t, k) => { const m = unit(FN[k]), id = t.map((q) => { const n = unit(N[q]); return put(q, [lerp(n[0], m[0], c), lerp(n[1], m[1], c), lerp(n[2], m[2], c)]); }); g.tri(id[0], id[1], id[2]); });
}

/** Round bar whose thickness changes: [x, y, z, r] points, smoothed, with round ends. Limbs, stems, horns. */
export function limb(g: Geo, pts: readonly V4[], n = 8, sub = 3, round = true): void {
  let p = spline(pts, sub);
  if (round) {
    const cap = (a: number[], b: number[]): number[][] => { const l = dist(a, b) || 1, r = a[3]; return [.7, 1].map((t, i) => [a[0] + (a[0] - b[0]) / l * r * t, a[1] + (a[1] - b[1]) / l * r * t, a[2] + (a[2] - b[2]) / l * r * t, i ? 0 : r * .71]); };
    const s = cap(p[0], p[1]), e = cap(p[p.length - 1], p[p.length - 2]); p = [s[1], s[0], ...p, ...e];
  }
  const c = p.length, rings: number[][] = []; let px = 0, py = 0, pz = 0, L = 0;
  for (let i = 0; i < c; i++) {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(c - 1, i + 1)], q = p[i], tl = dist(a, b) || 1, tx = (b[0] - a[0]) / tl, ty = (b[1] - a[1]) / tl, tz = (b[2] - a[2]) / tl, k = (b[3] - a[3]) / tl;
    if (i === 0) { if (Math.abs(ty) < .9) { px = -tz; pz = tx; } else px = 1; } else L += dist(q, p[i - 1]);
    const d = px * tx + py * ty + pz * tz; px -= d * tx; py -= d * ty; pz -= d * tz; const l = Math.hypot(px, py, pz) || 1; px /= l; py /= l; pz /= l;
    const qx = ty * pz - tz * py, qy = tz * px - tx * pz, qz = tx * py - ty * px, ring: number[] = [];
    for (let s = 0; s <= n; s++) { const t = (s / n) * TAU, cs = Math.cos(t), sn = Math.sin(t), nx = px * cs + qx * sn, ny = py * cs + qy * sn, nz = pz * cs + qz * sn; ring.push(g.v(q[0] + nx * q[3], q[1] + ny * q[3], q[2] + nz * q[3], nx - tx * k, ny - ty * k, nz - tz * k, t * q[3], L)); }
    rings.push(ring);
  }
  for (let i = 0; i + 1 < c; i++) { const a = rings[i], b = rings[i + 1]; for (let k = 0; k < n; k++) { if (p[i][3] > 1e-6) g.tri(a[k], a[k + 1], b[k + 1]); if (p[i + 1][3] > 1e-6) g.tri(a[k], b[k + 1], b[k]); } }
}

/** Skin over stacked ovals [y, centre x, centre z, half width, half depth]. `fold` adds metres to the radius, like cloth. */
export function body(g: Geo, rings: readonly V5[], n: number, sub: number, fold?: (t: number, y: number) => number, o: SkinOpt = {}): void {
  const R = spline(rings, sub);
  skin(g, n, R.length - 1, (i, j) => { const q = R[j], t = (i / n) * TAU, s = Math.sin(t), c = Math.cos(t), f = fold && q[3] > 1e-3 ? fold(t, q[0]) : 0; return [q[1] + s * (Math.max(0, q[3]) + f), q[0], q[2] + c * (Math.max(0, q[4]) + f)]; }, { wrap: true, ...o });
}

/** Lathe with an oval plan or a part turn, angles from +z towards +x. A scaled `Geo.lathe` would bend the normals. */
export function turn(g: Geo, pts: readonly V2[], n: number, kx = 1, kz = 1, a0 = 0, a1 = TAU): void {
  const nor = pts.slice(1).map((p, i): V2 => { const dr = p[0] - pts[i][0], dy = p[1] - pts[i][1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; }); let L = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [r0, y0] = pts[i], [r1, y1] = pts[i + 1], m = nor[i], len = Math.hypot(r1 - r0, y1 - y0), id: number[] = []; if (len < 1e-6) continue;
    const sm = (k?: V2): V2 => (k && k[0] * m[0] + k[1] * m[1] > .55 ? [k[0] + m[0], k[1] + m[1]] : m), a = sm(nor[i - 1]), b = sm(nor[i + 1]);
    for (let k = 0; k <= n; k++) { const t = lerp(a0, a1, k / n), s = Math.sin(t), c = Math.cos(t), u = t * Math.max(r0, r1) * (kx + kz) / 2; id.push(g.v(s * r0 * kx, y0, c * r0 * kz, s * a[0] / kx, a[1], c * a[0] / kz, u, L), g.v(s * r1 * kx, y1, c * r1 * kz, s * b[0] / kx, b[1], c * b[0] / kz, u, L + len)); }
    for (let k = 0; k < n; k++) { const p = k * 2; if (r0 > 1e-5) g.tri(id[p], id[p + 2], id[p + 3]); if (r1 > 1e-5) g.tri(id[p], id[p + 3], id[p + 1]); }
    L += len;
  }
}

/** Turned shape with `n` flat sides: [apothem, y] points, bottom to top. One side faces +z. */
export function faceted(g: Geo, pts: readonly V2[], n: number): void {
  const k = 1 / Math.cos(PI / n), P = (r: number, t: number, y: number): V3 => [Math.sin(t) * r * k, y, Math.cos(t) * r * k];
  for (let s = 0; s < n; s++) for (let i = 0; i + 1 < pts.length; i++) {
    const a = (s - .5) / n * TAU, b = (s + .5) / n * TAU, [r0, y0] = pts[i], [r1, y1] = pts[i + 1];
    g.poly([...(r0 > 1e-5 ? [P(r0, a, y0), P(r0, b, y0)] : [[0, y0, 0] as V3]), ...(r1 > 1e-5 ? [P(r1, b, y1), P(r1, a, y1)] : [[0, y1, 0] as V3])]);
  }
}
/** Rectangular version: [offset, y] points round a plan of half sizes hx, hz. */
export function block(g: Geo, pts: readonly V2[], hx: number, hz: number, cap = true): void {
  for (let i = 0; i + 1 < pts.length; i++) for (let s = 0; s < 4; s++) { const [a, y0] = pts[i], [b, y1] = pts[i + 1], w = s & 1 ? hz : hx, d = s & 1 ? hx : hz; g.push().rotY(s * PI / 2); g.poly([[-w - a, y0, d + a], [w + a, y0, d + a], [w + b, y1, d + b], [-w - b, y1, d + b]]); g.pop(); }
  if (cap) { const [o, y] = pts[pts.length - 1]; g.flat(-hx - o, -hz - o, hx + o, hz + o, y); }
}
/** Chamfered near, a plain box further away. */
export const bv = (g: Geo, lod: Lod, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, b = .01, bottom = false): void => { if (lod) g.box(x0, y0, z0, x1, y1, z1, bottom ? F.all : F.all & ~F.ny); else g.bevel(x0, y0, z0, x1, y1, z1, Math.min(b, (x1 - x0) * .45, (y1 - y0) * .45, (z1 - z0) * .45), bottom); };
/** Panel in a wall: a sloped moulding `w` wide going `d` in (or out, when negative), then the field. */
export function panel(g: Geo, x0: number, y0: number, x1: number, y1: number, z: number, w: number, d: number): void {
  const a = z - d, X0 = x0 + w, X1 = x1 - w, Y0 = y0 + w, Y1 = y1 - w;
  g.poly([[x0, y0, z], [x1, y0, z], [X1, Y0, a], [X0, Y0, a]]); g.poly([[X0, Y1, a], [X1, Y1, a], [x1, y1, z], [x0, y1, z]]); g.poly([[x0, y0, z], [X0, Y0, a], [X0, Y1, a], [x0, y1, z]]); g.poly([[X1, Y0, a], [x1, y0, z], [x1, y1, z], [X1, Y1, a]]); g.rect(X0, Y0, X1, Y1, a);
}
/** Flat round plate facing +z. */
export function disc(g: Geo, x: number, y: number, z: number, r: number, n = 12, ry = r): void { g.poly(Array.from({ length: n }, (_, i): V3 => [x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * ry, z])); }

/** Glowing wall-facing rectangle in nx by ny cells; `f(u, v)` gives the power. `back` turns it round. `pale` is how light the surface is by day: the shader paints a source with a quarter of its tint, so less tint and more power looks the same at night and like dark glass at noon. */
export function glow(g: Geo, col: RGB, f: (u: number, v: number) => number, x0: number, y0: number, x1: number, y1: number, z: number, nx = 1, ny = 1, on: OnClass = 'always', back = false, pale = 1): void {
  const c: RGB = [col[0] * pale, col[1] * pale, col[2] * pale];
  const id: number[] = [], W = nx + 1;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = lerp(x0, x1, i / nx), y = lerp(y0, y1, j / ny); g.emit(c, f(i / nx, j / ny) / pale, on); id.push(g.v(x, y, z, 0, 0, back ? -1 : 1, x, y, 1)); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = id[j * W + i], b = id[j * W + i + 1], d = id[(j + 1) * W + i], e = id[(j + 1) * W + i + 1]; if (back) { g.tri(a, e, b); g.tri(a, d, e); } else { g.tri(a, b, e); g.tri(a, e, d); } }
}
/** Print region as large as fits in the rectangle, centred and never stretched. */
export function sheet(g: Geo, name: string, x0: number, y0: number, x1: number, y1: number, z: number, light = 0, on: OnClass = 'always', tint: RGB = [1, 1, 1]): void {
  const a = prAspect(name), w = x1 - x0, h = y1 - y0, W = Math.min(w, h * a), H = W / a, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; g.print(pr(name), cx - W / 2, cy - H / 2, cx + W / 2, cy + H / 2, z, light, on, tint);
}

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Part of a print region, `u` and `v` trimmed off each side. */
export const crop = (name: string, u: number, v: number): readonly [number, number, number, number] => { const [a, b, c, d] = pr(name); return [lerp(a, c, u), lerp(b, d, v), lerp(a, c, 1 - u), lerp(b, d, 1 - v)]; };

/** Small folded leaves lying on a surface with their tips lifted. `at` gives a point and the way it faces; `lift` 0 is flat, 1 stands off. Wound outwards: the city material draws one side only. */
export function leaves(g: Geo, r: Rng, n: number, size: number, at: () => readonly [V3, V3], tints: readonly RGB[], wide = .42, lift = .45): void {
  for (let i = 0; i < n; i++) {
    const [p, d] = at(), L = size * r.r(.7, 1.3), e = unit(cross(d, unit([r.r(-1, 1), r.r(-1, 1), r.r(-1, 1)]))), up = lift * r.r(.2, 1.5), t = unit([e[0] + d[0] * up, e[1] + d[1] * up, e[2] + d[2] * up]), q0 = unit(cross(d, t)), ro = r.r(-.5, .5);
    const s = unit([q0[0] + d[0] * ro, q0[1] + d[1] * ro, q0[2] + d[2] * ro]), w = L * wide, k = r.r(.65, 1.25), c = r.pick(tints);
    g.layer('grass', { tint: [c[0] * k, c[1] * k, c[2] * k], rough: .8, dirt: 0 });
    const q = (l: number, o: number, ao: number): number => g.v(p[0] + t[0] * L * l + s[0] * o * w, p[1] + t[1] * L * l + s[1] * o * w, p[2] + t[2] * L * l + s[2] * o * w, d[0] + s[0] * o * .7 + t[0] * .3, d[1] + s[1] * o * .7 + .25, d[2] + s[2] * o * .7 + t[2] * .3, p[0] * 3 + l * L, p[1] * 3 + o * w, ao);
    const A = q(0, 0, .5), B = q(.5, 1, .9), C = q(1, 0, 1), D = q(.5, -1, .9); if (dot(cross(s, t), d) > 0) { g.tri(A, B, C); g.tri(A, C, D); } else { g.tri(A, C, B); g.tri(A, D, C); }
  }
}
/** Flower heads: small cupped fans, darker in the middle. */
export function blooms(g: Geo, r: Rng, n: number, size: number, at: () => readonly [V3, V3], tints: readonly RGB[]): void {
  for (let i = 0; i < n; i++) {
    const [p, d0] = at(), d = unit([d0[0] + r.r(-.3, .3), d0[1] + r.r(.1, .7), d0[2] + r.r(-.3, .3)]), a = unit(cross(d, unit([r.r(-1, 1), .3, r.r(-1, 1)]))), b = cross(d, a), R = size * r.r(.7, 1.25), c = r.pick(tints), k = r.r(.75, 1.2), m = 7, id: number[] = [];
    const v = (u: number, w: number, h: number, q: number, nr: number): number => { g.layer('plain', { tint: [c[0] * q, c[1] * q, c[2] * q], rough: .75, dirt: 0 }); return g.v(p[0] + a[0] * u + b[0] * w + d[0] * h, p[1] + a[1] * u + b[1] * w + d[1] * h, p[2] + a[2] * u + b[2] * w + d[2] * h, d[0] + (a[0] * u + b[0] * w) * nr, d[1] + (a[1] * u + b[1] * w) * nr, d[2] + (a[2] * u + b[2] * w) * nr, u, w, 1); };
    const o = v(0, 0, 0, k * .45, 0); for (let j = 0; j < m; j++) { const t = j / m * TAU, q = R * r.r(.75, 1.1); id.push(v(Math.cos(t) * q, Math.sin(t) * q, R * .35, k, .5 / R)); } for (let j = 0; j < m; j++) g.tri(o, id[j], id[(j + 1) % m]);
  }
}
/** Clipped shrub: `p` 2 is a ball, 8 a box. A dark uneven core with leaves standing off it. */
export function bush(g: Geo, lod: Lod, r: Rng, c: V3, s: V3, o: { p?: number; leaf: number; n: number; tints: readonly RGB[]; loose?: number; wide?: number; lift?: number }): void {
  const p = o.p ?? 2, seed = r.i(1, 999), rad = (x: number, y: number, z: number): number => (Math.abs(x / s[0]) ** p + Math.abs(y / s[1]) ** p + Math.abs(z / s[2]) ** p) ** (-1 / p), nu = [18, 10, 6][lod], nv = [11, 6, 4][lod], m = o.tints[0], k = lod === 2 ? .85 : .3;
  g.layer('grass', { tint: [m[0] * k, m[1] * k, m[2] * k], rough: 1, dirt: 0 });
  if (lod === 2 && p > 4) { g.ao = .8; g.box(c[0] - s[0], c[1] - s[1], c[2] - s[2], c[0] + s[0], c[1] + s[1], c[2] + s[2], F.all & ~F.ny); g.ao = 1; return; }
  skin(g, nu, nv, (i, j) => { const a = i / nu * TAU, b = (j / nv - .5) * PI, x = Math.cos(b) * Math.sin(a), y = Math.sin(b), z = Math.cos(b) * Math.cos(a), R = rad(x, y, z) * ((lod === 2 ? 1 : .9) + noise(x * 5, y * 5, z * 5, seed) * .08); return [c[0] + x * R, c[1] + y * R, c[2] + z * R]; }, { wrap: true, crease: .3, ao: (q) => .5 + .5 * sst(-s[1], s[1] * .6, q[1] - c[1]) });
  if (lod === 2) return;
  leaves(g, r, Math.round(o.n * (lod ? .22 : 1)), o.leaf * (lod ? 2 : 1), shell(r, c, s, p, .9, 1 + (o.loose ?? .04)), o.tints, o.wide, o.lift);
}
/** Even scatter over a ball (`p` 2) or a rounded box, between `lo` and `hi` times its size. */
export const shell = (r: Rng, c: V3, s: V3, p: number, lo: number, hi: number) => (): readonly [V3, V3] => {
  let d: V3; if (p > 4) { const A = s[1] * s[2], B = s[0] * s[2], C = s[0] * s[1], k = r.f() * (A + B + C), e = r.chance(.5) ? 1 : -1, u = r.r(-1, 1), w = r.r(-1, 1); d = k < A ? [e * s[0], u * s[1], w * s[2]] : k < A + B ? [u * s[0], e * s[1], w * s[2]] : [u * s[0], w * s[1], e * s[2]]; } else { const y = r.r(-1, 1), a = r.r(0, TAU), q = Math.sqrt(1 - y * y); d = [q * Math.sin(a) * s[0], y * s[1], q * Math.cos(a) * s[2]]; }
  const f = (i: 0 | 1 | 2): number => Math.abs(d[i] / s[i]), R = (f(0) ** p + f(1) ** p + f(2) ** p) ** (-1 / p) * r.r(lo, hi), n = ([0, 1, 2] as const).map((i) => Math.sign(d[i]) * (f(i) * R) ** (p - 1) / s[i]); return [[c[0] + d[0] * R, c[1] + d[1] * R, c[2] + d[2] * R], unit(n)];
};

/** Darken everything built since vertex `from` near the ground. */
export function foot(g: Geo, from: number, h = .3, lo = .45): void { for (let i = from; i < g.nv; i++) g.col[i * 4 + 3] = Math.round(g.col[i * 4 + 3] * lerp(lo, 1, sst(0, h, g.pos[i * 3 + 1]))); }

/** Royal crown in relief on a wall, about `s` wide, standing on y. */
export function crown(g: Geo, lod: Lod, x: number, y: number, z: number, s: number): void {
  g.push().move(x, y, z).scale(s);
  g.prism([[-.4, 0], [.4, 0], [.42, .16], [.5, .34], [.42, .52], [.2, .6], [.06, .56], [.06, .78], [-.06, .78], [-.06, .56], [-.2, .6], [-.42, .52], [-.5, .34], [-.42, .16]], 0, lod ? .06 : .03, false, true);
  if (!lod) {
    g.bevel(-.42, 0, 0, .42, .13, .09, .02);
    for (const k of [-1, 1]) g.tube([[.39 * k, .13, .04], [.48 * k, .34, .05], [.36 * k, .53, .06], [.13 * k, .57, .06], [0, .5, .06]], .04, 5);
    g.tube([[0, .13, .06], [0, .32, .09], [0, .5, .06]], .04, 5); for (const k of [-.33, 0, .33]) g.sphere(k, .2, .06, .06, 6); g.sphere(0, .63, .05, .08, 6); g.box(-.022, .7, .03, .022, .9, .07); g.box(-.075, .77, .03, .075, .82, .07);
  }
  g.pop();
}
