import { SIZE, pierById } from './places';
import raw from './course.json';
import type { BoatKind } from '../../contracts/river';

/** Lines on the water, points 10 m apart in the direction of travel. */
export type LaneId = 'down' | 'downslow' | 'up' | 'upslow';
const { bridges, ...course } = raw as unknown as Record<LaneId | 'bridges', number[][]>;
const lanes = Object.fromEntries(Object.entries(course).map(([k, p]) => [k, Float64Array.from(p.flat())])) as Record<LaneId, Float64Array>;
const STEP = 10;
/** Metres sideways that take her past whoever lies at the next berth. */
const CLEAR = 12;
export const isDown = (l: LaneId): boolean => l.startsWith('down');
/** Metres along a lane of the point nearest to x, z. */
export function along(lane: LaneId, x: number, z: number): number {
  const p = lanes[lane]; let best = Infinity, at = 0;
  for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = dx * dx + dz * dz, u = Math.max(0, Math.min(1, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / L)), d = (p[i] + dx * u - x) ** 2 + (p[i + 1] + dz * u - z) ** 2; if (d < best) { best = d; at = (i / 2 + u) * STEP; } }
  return at;
}
export const laneLength = (lane: LaneId): number => (lanes[lane].length / 2 - 1) * STEP;
type V2 = [number, number];
export function onLane(lane: LaneId, s: number): { p: V2; t: V2 } {
  const p = lanes[lane], n = p.length / 2 - 1, u = Math.max(0, Math.min(n - 1e-6, s / STEP)), i = Math.floor(u), f = u - i, at = (k: number, c: number): number => p[Math.max(0, Math.min(n, k)) * 2 + c], a: V2 = [0, 0], t: V2 = [0, 0];
  for (const c of [0, 1] as const) { const q = at(i - 1, c), r = at(i, c), v = at(i + 1, c), w = at(i + 2, c); a[c] = 0.5 * (2 * r + (v - q) * f + (2 * q - 5 * r + 4 * v - w) * f * f + (3 * r - q - 3 * v + w) * f ** 3); t[c] = 0.5 * (v - q + 2 * (2 * q - 5 * r + 4 * v - w) * f + 3 * (3 * r - q - 3 * v + w) * f * f); }
  const l = Math.hypot(t[0], t[1]) || 1; return { p: a, t: [t[0] / l, t[1] / l] };
}

const arches = new Map<LaneId, number[][]>();
/** Every bridge: metres along the lane, and metres before and behind it in which one had better sail straight. */
const spans = (lane: LaneId): number[][] => { let a = arches.get(lane); if (!a) arches.set(lane, (a = bridges.map(([x, z, c]) => [along(lane, x, z), c]).sort((p, q) => p[0] - q[0]))); return a; };

/** One leg of a journey. */
export type Leg =
  | { do: 'enter'; lane: LaneId } /** Come in at the edge of the map. */
  | { do: 'call'; pier: string; slot?: number; wait: number } /** Come alongside, wait, go on. */
  | { do: 'over'; lane: LaneId } /** Move across to another line in the same direction. */
  | { do: 'round'; lane: LaneId; x?: number; z?: number } /** Turn in the stream and go back along the other line, here or when abreast of x, z. */
  | { do: 'pace'; speed: number; x: number; z: number } /** Another speed from abreast of x, z. */
  | { do: 'leave' };

/** Where a boat is at every full second of her journey. */
export interface Track { seconds: number; x: Float32Array; z: Float32Array; /** Radians, not wrapped. */ h: Float32Array; /** Metres sailed. */ s: Float32Array; /** From when to when she lies alongside. */ stops: [number, number][] }

/** Alongside: hull clear of the pontoon by half a metre of fender, bow the way she travels. */
export function berth(pier: string, slot: number, kind: BoatKind, dir: V2): { p: V2; t: V2; out: V2 } {
  const q = pierById.get(pier)!, a = (q.h * Math.PI) / 180, f: V2 = [Math.sin(a), -Math.cos(a)], r: V2 = [Math.cos(a) * q.side, Math.sin(a) * q.side], o = q.w / 2 + SIZE[kind][1] / 2 + 0.6, same = f[0] * dir[0] + f[1] * dir[1] >= 0 ? 1 : -1;
  return { p: [q.x + f[0] * slot + r[0] * o, q.z + f[1] * slot + r[1] * o], t: [f[0] * same, f[1] * same], out: r };
}
const hermite = (a: V2, ta: V2, b: V2, tb: V2, u: number, ka: number, kb: number): V2 => { const u2 = u * u, u3 = u2 * u, h0 = 2 * u3 - 3 * u2 + 1, h1 = u3 - 2 * u2 + u, h2 = 3 * u2 - 2 * u3, h3 = u3 - u2; return [h0 * a[0] + h1 * ka * ta[0] + h2 * b[0] + h3 * kb * tb[0], h0 * a[1] + h1 * ka * ta[1] + h2 * b[1] + h3 * kb * tb[1]]; };

export function buildTrack(kind: BoatKind, speed: number, legs: readonly Leg[], tow = 0): Track {
  const X: number[] = [], Z: number[] = [], cap: number[] = [], halts = new Map<number, number>(), square = new Map<number, number>(), len = SIZE[kind][0], easy = kind === 'rib' || kind === 'lifeboat' || kind === 'police';
  let lane: LaneId = 'down', s = 0, v = speed, at: { p: V2; t: V2; out?: V2 } | null = null; // `at`: lying at a berth, off the lane
  const put = (p: V2, c = v): void => { const n = X.length; if (n && Math.hypot(p[0] - X[n - 1], p[1] - Z[n - 1]) < 0.8) { cap[n - 1] = Math.min(cap[n - 1], c); return; } X.push(p[0]); Z.push(p[1]); cap.push(c); };
  const curve = (a: { p: V2; t: V2 }, b: { p: V2; t: V2 }, k = 1): void => { const d = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]), n = Math.max(6, Math.ceil(d / 3)); for (let i = 1; i <= n; i++) put(hermite(a.p, a.t, b.p, b.t, i / n, d * k, d * k)); };
  const sail = (to: number): void => { for (let q = s + 4; q < to; q += 4) put(onLane(lane, q).p); if (to > s) put(onLane(lane, to).p); s = Math.max(s, to); };
  /** From a berth, or from wherever she is, on to the lane some way ahead. */
  /** Off the pontoon, still parallel to it. */
  const shove = (): void => { const b = at!; if (!b.out) return; at = { p: [b.p[0] + b.t[0] * len * 0.75 + b.out[0] * CLEAR, b.p[1] + b.t[1] * len * 0.75 + b.out[1] * CLEAR], t: b.t }; curve(b, at); };
  const join = (): void => { if (!at) return; shove(); const q0 = along(lane, at.p[0], at.p[1]), l0 = onLane(lane, q0), off = Math.hypot(l0.p[0] - at.p[0], l0.p[1] - at.p[1]), [next, c] = spans(lane).find((b) => b[0] > q0 + 20) ?? [Infinity, 0], ahead = Math.min(Math.max(len * 2.6, off * 1.9 + 30), Math.max(len * 1.6, off * 0.9, next - c - q0)); s = q0 + ahead; curve(at, onLane(lane, s)); at = null; };
  for (const g of legs) {
    if (g.do === 'enter') { lane = g.lane; s = 0; put(onLane(lane, 0).p); }
    else if (g.do === 'pace') { if (at) join(); sail(along(lane, g.x, g.z)); v = g.speed; }
    else if (g.do === 'over') { if (at) { lane = g.lane; continue; } const a = onLane(lane, s); lane = g.lane; const q = along(lane, a.p[0], a.p[1]); s = q + 160; curve(a, onLane(lane, s)); }
    else if (g.do === 'call') {
      const q = pierById.get(g.pier)!, mid = along(lane, q.x, q.z), b = berth(g.pier, g.slot ?? 0, kind, onLane(lane, mid).t), qb = along(lane, b.p[0], b.p[1]), l0 = onLane(lane, qb), off = Math.hypot(l0.p[0] - b.p[0], l0.p[1] - b.p[1]);
      const [last, c] = spans(lane).findLast((x) => x[0] < qb - 20) ?? [-Infinity, 0], back = Math.min(Math.max(len * 2.8, off * 2.1 + 40), Math.max(len * 1.7, off * 0.9 + len * 0.75, qb - last - c));
      // the last stretch runs straight in, closing with the pontoon at a small angle
      const short: { p: V2; t: V2 } = { p: [b.p[0] - b.t[0] * len * 0.75 + b.out[0] * CLEAR, b.p[1] - b.t[1] * len * 0.75 + b.out[1] * CLEAR], t: b.t };
      if (at && qb - along(lane, at.p[0], at.p[1]) < back + len * 5) { shove(); curve(at, short); } else { if (at) join(); sail(Math.max(s, qb - back)); curve(onLane(lane, s), short); } // from pier to pier without going out to the lane
      curve(short, b); halts.set(X.length - 1, g.wait); square.set(X.length - 1, Math.atan2(b.t[0], -b.t[1])); at = b;
    } else if (g.do === 'round') {
      if (g.x !== undefined) { if (at) join(); sail(along(lane, g.x, g.z!)); }
      const a: { p: V2; t: V2 } = at ?? onLane(lane, s); lane = g.lane; const o = onLane(lane, along(lane, a.p[0], a.p[1])), to: V2 = [o.p[0] - a.p[0], o.p[1] - a.p[1]], wide = Math.hypot(to[0], to[1]), right = a.t[0] * to[1] - a.t[1] * to[0] > 0 ? 1 : -1, R = Math.max(len * 0.62, Math.min(wide / 2, len * 1.1));
      // straight on for a length, half a circle towards the other line, then on to it
      const wideOf = len * 0.42 + 2, run = len * (at ? 0.9 : 0.3), c0: V2 = [a.p[0] + a.t[0] * run, a.p[1] + a.t[1] * run], n: V2 = [-a.t[1] * right, a.t[0] * right]; if (at) for (let i = 1; i <= 8; i++) { const u = i / 8, w = u * u * (3 - 2 * u); put([a.p[0] + a.t[0] * run * u + n[0] * wideOf * w, a.p[1] + a.t[1] * run * u + n[1] * wideOf * w], 1.2); } else for (let i = 1; i <= 4; i++) put([a.p[0] + (a.t[0] * run * i) / 4, a.p[1] + (a.t[1] * run * i) / 4], 2.4);
      const base: V2 = at ? [c0[0] + n[0] * wideOf, c0[1] + n[1] * wideOf] : c0; for (let i = 1; i <= 20; i++) { const w = (i / 20) * Math.PI; put([base[0] + n[0] * R * (1 - Math.cos(w)) + a.t[0] * R * Math.sin(w), base[1] + n[1] * R * (1 - Math.cos(w)) + a.t[1] * R * Math.sin(w)], easy ? 3 : 2); }
      at = { p: [base[0] + n[0] * 2 * R, base[1] + n[1] * 2 * R], t: [-a.t[0], -a.t[1]] }; join();
    } else { if (at) join(); sail(laneLength(lane)); }
  }
  return time(X, Z, cap, halts, square, easy ? 0.7 : tow ? 0.05 : 0.22, easy ? 0.6 : tow ? 0.05 : 0.12, len * 1.35);
}

/** Speed along a line of points: no faster than allowed, no harder in bends, at rest where she lies alongside. */
function time(X: number[], Z: number[], cap: number[], halts: Map<number, number>, /** Heading alongside. */ square: Map<number, number>, up: number, down: number, hold: number): Track {
  const n = X.length, d = new Float64Array(n), v = new Float64Array(n), H = new Float64Array(n);
  for (let i = 1; i < n; i++) d[i] = Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]);
  let last = 0; const raw = (i: number): number => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = X[b] - X[a], dz = Z[b] - Z[a]; return Math.hypot(dx, dz) < 1e-6 ? last : Math.atan2(dx, -dz); };
  for (let i = 0; i < n; i++) { let h = raw(i); while (h - last > Math.PI) h -= 2 * Math.PI; while (h - last < -Math.PI) h += 2 * Math.PI; H[i] = last = i ? h : raw(0); }
  // near a berth she is moved sideways by her thrusters, with the hull parallel to the pontoon
  for (const i of halts.keys()) { let h = square.get(i)!; while (h - H[i] > Math.PI) h -= 2 * Math.PI; while (h - H[i] < -Math.PI) h += 2 * Math.PI; for (const way of [-1, 1]) for (let k = i, far = 0; k >= 0 && k < n; k += way) { if (k !== i) far += d[way > 0 ? k : k + 1]; if (far > hold) break; const u = Math.max(0, far / hold - 0.3) / 0.7, q = u * u * (3 - 2 * u); H[k] = h + (H[k] - h) * q; } }
  const G = H.slice(); for (let k = 0; k < 3; k++) { for (let i = 1; i < n - 1; i++) if (!halts.has(i)) H[i] = (G[i - 1] + 2 * G[i] + G[i + 1]) / 4; G.set(H); }
  for (let i = 0; i < n; i++) { const bend = i ? Math.abs(H[i] - H[i - 1]) / Math.max(0.5, d[i]) : 0; v[i] = halts.has(i) ? 0 : Math.max(0.5, Math.min(cap[i], Math.sqrt(0.32 / Math.max(1e-6, bend)))); }
  if (cap.length) { for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * up * d[i])); for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * down * d[i + 1])); }
  const T = new Float64Array(n), S = new Float64Array(n), stops: [number, number][] = []; for (let i = 1; i < n; i++) { const w = halts.get(i - 1) ?? 0; if (w) { stops.push([T[i - 1], T[i - 1] + w]); } T[i] = T[i - 1] + w + d[i] / Math.max(0.12, (v[i] + v[i - 1]) / 2); S[i] = S[i - 1] + d[i]; }
  const end = halts.get(n - 1) ?? 0; if (end) stops.push([T[n - 1], T[n - 1] + end]); const seconds = Math.floor(T[n - 1] + end), out: Track = { seconds, x: new Float32Array(seconds + 1), z: new Float32Array(seconds + 1), h: new Float32Array(seconds + 1), s: new Float32Array(seconds + 1), stops };
  for (let t = 0, i = 0; t <= seconds; t++) {
    while (i < n - 2 && T[i + 1] <= t) i++; const wait = halts.get(i) ?? 0, a = T[i] + wait, u = t <= a ? 0 : Math.min(1, (t - a) / Math.max(1e-6, T[i + 1] - a)), v0 = v[i], v1 = v[i + 1], f = v0 + v1 < 0.3 ? u : (2 * v0 * u + (v1 - v0) * u * u) / (v0 + v1); // speed changes evenly between two points
    out.x[t] = X[i] + (X[i + 1] - X[i]) * f; out.z[t] = Z[i] + (Z[i + 1] - Z[i]) * f; out.h[t] = H[i] + (H[i + 1] - H[i]) * f; out.s[t] = S[i] + d[i + 1] * f;
  }
  return out;
}
/** Second at which she had sailed `s` metres, searched backwards from second `from`. */
export function when(t: Track, s: number, from: number): number {
  let lo = 0, hi = Math.min(t.seconds, Math.ceil(from)); if (s <= 0) return 0; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t.s[m] < s) lo = m; else hi = m; } const a = t.s[lo], b = t.s[hi]; return lo + (b > a ? (s - a) / (b - a) : 0);
}
