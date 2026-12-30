import earcut from 'earcut';
import type { Lamp, Prop, ShopKind } from '../../../contracts/tile';
import type { Lod } from '../build/parts';
import type { Glow, TextPage } from '../build/shop';
import type { Geo } from '../kit/geo';
import type { LayerName, RGB } from '../kit/mats';
import { hyp } from '../kit/rng';
import type { Run } from './runs';

export type { Lod };
export interface Skin { layer: LayerName; tint: RGB; dirt: number; rough?: number; metal?: number }
export const skin = (g: Geo, s: Skin): Geo => g.layer(s.layer, { tint: s.tint, dirt: s.dirt, rough: s.rough ?? 1, metal: s.metal ?? 0 });
export type P2 = readonly [number, number];
/** Something small enough to change its level of detail as one, in one 64 m cell of the tile. */
export interface Piece { cell: number; top: number; x: number; z: number; draw(g: Geo, lod: Lod): void }
/** Rooms for the arches that have a bar or a shop in them. */
export interface Lib { byKind: Record<string, number[]>; avg: RGB[] }
/** Somebody who trades from a railway arch: where the door is. */
export interface Firm { x: number; z: number; name: string; kind: ShopKind; taken?: boolean }
/** What a builder may use and where it leaves its work. */
export interface Site {
  i: number; j: number; ox: number; oz: number; lib: Lib; page: TextPage; glows: Glow[]; pieces: Piece[]; props: Prop[]; lamps: Lamp[];
  /** Businesses in the arches, from the map. */ firms: Firm[];
  /** What a wall at this place belongs to, by the buildings and monuments beside it. */ beside(x: number, z: number): 'public' | 'office' | 'home';
  /** Ground under a point: height and `GroundMat`. */ at(x: number, z: number): { y: number; mat: number } | null;
}
export const m = (layer: LayerName, r: number, g: number, b: number, dirt = .35, rough = 1): Skin => ({ layer, tint: [r, g, b], dirt, rough });

/** A stretch of a run without a sharp corner. */
export interface Leg { run: Run; s0: number; s1: number; /** Turn at each end in radians, positive where the outside folds outwards. */ k0: number; k1: number }
/** Where a run passes `s` metres from its start, with everything it knows there. */
export function on(r: Run, s: number): { x: number; z: number; lo: number; hi: number; in: number } {
  const S = r.s, n = S.length; let i = 1; while (i < n - 1 && S[i] < s) i++; const L = S[i] - S[i - 1] || 1, u = Math.min(1, Math.max(0, (s - S[i - 1]) / L)), f = (a: number[]): number => a[i - 1] + (a[i] - a[i - 1]) * u; return { x: f(r.x), z: f(r.z), lo: f(r.lo), hi: f(r.hi), in: f(r.in) };
}
export function legs(r: Run, bend = .3): Leg[] {
  const n = r.s.length, out: Leg[] = [], dir = (i: number): number => Math.atan2(r.z[i + 1] - r.z[i], r.x[i + 1] - r.x[i]), turn = (i: number): number => { let d = dir(i) - dir(i - 1); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
  let a = 0, k = 0; for (let i = 1; i < n - 1; i++) { const t = turn(i); if (Math.abs(t) < bend) continue; out.push({ run: r, s0: r.s[a], s1: r.s[i], k0: k, k1: t }); a = i; k = t; } out.push({ run: r, s0: r.s[a], s1: r.s[n - 1], k0: k, k1: 0 });
  if (r.ring && n > 2) { let t = dir(0) - dir(n - 2); if (t > Math.PI) t -= 2 * Math.PI; if (t < -Math.PI) t += 2 * Math.PI; if (Math.abs(t) >= bend) { out[0].k0 = t; out[out.length - 1].k1 = t; } } return out;
}
/** Equal bays of about `want` metres. */
export function bays(l: Leg, want: number, least = 1): [number, number][] { const L = l.s1 - l.s0, n = Math.max(least, Math.round(L / want)); return Array.from({ length: n }, (_, i) => [l.s0 + (L * i) / n, l.s0 + (L * (i + 1)) / n]); }

/**
 * Registers a piece that is drawn in the frame of a stretch of wall: x along it from `s0`, z out of it, y up from `y0`. With `y1` the frame leans, so that a
 * parapet follows its deck. The brickwork of neighbours runs on: `g.uo` carries the metres along.
 */
export function stand(site: Site, r: Run, s0: number, s1: number, y0: number, y1: number, top: number, draw: (g: Geo, lod: Lod, w: number) => void, /** How far the thing stands out from its line: at a corner it goes on that much further, so that no wedge stays open. */ out = 0): void {
  let a = on(r, s0), b = on(r, s1), L = hyp(b.x - a.x, b.z - a.z); if (L < .02) return; const tx = (b.x - a.x) / L, tz = (b.z - a.z) / L;
  if (out) { const more = (s: number, d: 1 | -1): number => { const q = s + d * .3, all = r.s[r.s.length - 1], c = on(r, r.ring ? (q + all) % all : q), e = on(r, s), l = hyp(c.x - e.x, c.z - e.z); if (l < .05) return 0; const cos = Math.min(1, Math.max(-1, (((c.x - e.x) * tx + (c.z - e.z) * tz) * d) / l)); return cos > .996 || cos < -.2 ? 0 : out * Math.sqrt((1 - cos) / (1 + cos)); }, m0 = more(s0, -1), m1 = more(s1, 1), k = (y1 - y0) / L; if (m0) { a = { ...a, x: a.x - tx * m0, z: a.z - tz * m0 }; y0 -= k * m0; } if (m1) { b = { ...b, x: b.x + tx * m1, z: b.z + tz * m1 }; y1 += k * m1; } L += m0 + m1; }
  piece(site, (a.x + b.x) / 2, (a.z + b.z) / 2, top, (g, lod) => { g.push().wall(a.x - site.ox, y0, a.z - site.oz, tx, tz); g.m[1] = (y1 - y0) / L; g.uo = Math.round((s0 + (Math.abs(a.x) + Math.abs(a.z)) % 7) * 100) / 100; g.vo = y0; draw(g, lod, L); g.uo = g.vo = 0; g.ao = 1; g.pop(); });
}
export function piece(site: Site, x: number, z: number, top: number, draw: Piece['draw']): void { const c = (v: number): number => Math.min(3, Math.max(0, Math.floor(v / 64))); site.pieces.push({ cell: c(x - site.ox) + 4 * c(z - site.oz), top, x, z, draw }); }

/** Upright plate with holes in it, `z0` behind to `z1` in front. Holes and outline are [x, y] rings of any winding. */
export function pierced(g: Geo, outer: readonly P2[], holes: readonly (readonly P2[])[], z0: number, z1: number, back = true, rim = true): void {
  const all: P2[] = [...outer], at: number[] = []; for (const h of holes) { at.push(all.length); all.push(...h); } const t = earcut(all.flatMap((p) => [p[0], p[1]]), at), { uo, vo } = g;
  const side = (z: number, n: 1 | -1): void => { const id = all.map((p) => g.v(p[0], p[1], z, 0, 0, n, p[0] + uo, p[1] + vo)); for (let i = 0; i < t.length; i += 3) { const A = all[t[i]], B = all[t[i + 1]], C = all[t[i + 2]], w = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (w * n >= 0) g.tri(id[t[i]], id[t[i + 1]], id[t[i + 2]]); else g.tri(id[t[i]], id[t[i + 2]], id[t[i + 1]]); } };
  side(z1, 1); if (back) side(z0, -1); if (!rim) return;
  for (const h of holes) { let area = 0; for (let i = 0; i < h.length; i++) { const p = h[i], q = h[(i + 1) % h.length]; area += p[0] * q[1] - q[0] * p[1]; } const o = area > 0 ? h : h.slice().reverse(), ao = g.ao; g.ao = ao * .72; for (let i = 0; i < o.length; i++) { const p = o[i], q = o[(i + 1) % o.length], l = hyp(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l, a = g.v(p[0], p[1], z1, nx, ny, 0, z1, p[1] + vo), b = g.v(q[0], q[1], z1, nx, ny, 0, z1, q[1] + vo), c = g.v(q[0], q[1], z0, nx, ny, 0, z0, q[1] + vo), d = g.v(p[0], p[1], z0, nx, ny, 0, z0, p[1] + vo); g.tri(a, b, c); g.tri(a, c, d); } g.ao = ao; }
}
export const box2 = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** Points of a circle, or of part of one, counter-clockwise. */
export const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n: number, ry = r): P2[] => Array.from({ length: n + 1 }, (_, i) => { const t = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(t) * r, cy + Math.sin(t) * ry] as const; });
export const ring = (cx: number, cy: number, r: number, n: number, ry = r): P2[] => arc(cx, cy, r, 0, Math.PI * 2, n, ry).slice(0, -1);
/** A rounded slot standing on end. */
export const slot = (cx: number, y0: number, y1: number, r: number, n = 4): P2[] => [...arc(cx, y1 - r, r, 0, Math.PI, n), ...arc(cx, y0 + r, r, Math.PI, Math.PI * 2, n)];
/** Height of a segmental arch over its springing line. */
export const rise = (x: number, half: number, up: number): number => { const R = (half * half + up * up) / (2 * up), d = R * R - x * x; return d <= 0 ? 0 : Math.max(0, Math.sqrt(d) - (R - up)); };
export const colour = (hex: number, k = 1): RGB => { const f = (v: number): number => ((v & 255) / 255) ** 2.2 * k; return [f(hex >> 16), f(hex >> 8), f(hex)]; };
/** Weathered paint on iron, by the colour in a photograph: those are of sunny days, so the paint itself is darker, and years of soot have dulled it. */
export const paint = (hex: number, dirt = .3, rough = .7): Skin => { const q = colour(hex, .62), l = q[0] * .3 + q[1] * .6 + q[2] * .1, c = q.map((v) => v + (l - v) * .16); return { layer: 'metal-paint', tint: [c[0] / .771, c[1] / .759, c[2] / .728], dirt, rough }; };
export const hash2 = (a: number, b: number): number => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Sweeps a closed outline of [z, y] points along x, with both ends shut if asked. */
export function extrude(g: Geo, pts: readonly P2[], x0: number, x1: number, ends = false): void {
  let area = 0; const n = pts.length; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; } const o = area > 0 ? pts : pts.slice().reverse(), { uo, vo } = g; let L = 0;
  for (let i = 0; i < n; i++) { const p = o[i], q = o[(i + 1) % n], l = hyp(q[0] - p[0], q[1] - p[1]); if (l < 1e-5) continue; const nz = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l, s = g.ao * (ny < -.5 ? .5 : ny < -.1 ? .72 : 1), v0 = vo + L, a = g.v(x0, p[1], p[0], 0, ny, nz, x0 + uo, v0, s), b = g.v(x1, p[1], p[0], 0, ny, nz, x1 + uo, v0, s), c = g.v(x1, q[1], q[0], 0, ny, nz, x1 + uo, v0 + l, s), d = g.v(x0, q[1], q[0], 0, ny, nz, x0 + uo, v0 + l, s); if (true) { g.tri(a, b, c); g.tri(a, c, d); } L += l; }
  if (!ends) return; const t = earcut(o.flatMap((p) => [p[0], p[1]])); for (const [x, s] of [[x0, -1], [x1, 1]] as const) { const id = o.map((p) => g.v(x, p[1], p[0], s, 0, 0, p[0] + uo, p[1] + vo)); for (let i = 0; i < t.length; i += 3) { const A = o[t[i]], B = o[t[i + 1]], C = o[t[i + 2]], w = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (w * s < 0) g.tri(id[t[i]], id[t[i + 1]], id[t[i + 2]]); else g.tri(id[t[i]], id[t[i + 2]], id[t[i + 1]]); } }
}
/** Cuts a run where `of` changes its answer, segment by segment. */
export function split<T>(r: Run, of: (x: number, z: number, i: number) => T): { run: Run; is: T }[] {
  const n = r.x.length, out: { run: Run; is: T }[] = []; let a = 0, is = of((r.x[0] + r.x[1]) / 2, (r.z[0] + r.z[1]) / 2, 0); const end = (b: number): void => { const c = <V>(q: V[]): V[] => q.slice(a, b + 1); out.push({ is, run: { ...r, x: c(r.x), z: c(r.z), lo: c(r.lo), hi: c(r.hi), in: c(r.in), s: c(r.s).map((v) => v - r.s[a]), ring: r.ring && a === 0 && b === n - 1 } }); };
  for (let i = 1; i + 1 < n; i++) { const q = of((r.x[i] + r.x[i + 1]) / 2, (r.z[i] + r.z[i + 1]) / 2, i); if (q !== is) { end(i); a = i; is = q; } } end(n - 1); return out;
}
/** The same box wall seen from its other side. */
export function turned(r: Run): Run {
  const n = r.x.length, x: number[] = [], z: number[] = []; for (let i = 0; i < n; i++) { let nx = 0, nz = 0; for (const [a, b] of [[i - 1, i], [i, i + 1]]) { if (a < 0 || b >= n) continue; const dx = r.x[b] - r.x[a], dz = r.z[b] - r.z[a], l = hyp(dx, dz) || 1; nx -= dz / l; nz += dx / l; } const l = hyp(nx, nz) || 1; x.push(r.x[i] - (nx / l) * r.thick); z.push(r.z[i] - (nz / l) * r.thick); }
  const L = r.s[n - 1], back = (a: number[]): number[] => a.slice().reverse(); return { ...r, x: back(x), z: back(z), lo: back(r.lo), hi: back(r.hi), in: back(r.in), s: back(r.s).map((v) => L - v) };
}
/** Hair-thin dark lines on a face at `z`: the joints between stones. `from` is the metres along the wall at x = 0, `dir` -1 on a face that runs the other way. */
export function joints(g: Geo, w: number, ys: readonly number[], len: number, z: number, top: number, from: number, dir: 1 | -1 = 1, wide = .009, k = .35): void {
  const ao = g.ao; g.ao = ao * k; for (let i = 0; i < ys.length; i++) { const y0 = ys[i], y1 = i + 1 < ys.length ? ys[i + 1] : top, shift = i % 2 ? .5 : 0, a = Math.min(from, from + dir * w), b = Math.max(from, from + dir * w); g.rect(0, y0 - wide / 2, w, y0 + wide / 2, z); for (let q = Math.ceil(a / len - shift); (q + shift) * len < b; q++) { const x = ((q + shift) * len - from) * dir; if (x > .02 && x < w - .02) g.rect(x - wide / 2, y0, x + wide / 2, y1, z); } } g.ao = ao;
}
