/** Where a camera with keys is at a moment of a film. Plain sums: no page, no graphics. `dev/press.mjs` says in words what a key can hold. */
import { forwardX, forwardZ, wrapAngle, type CabState } from '../../src/contracts';

/** What is sharp, and how wide the lens is open. */
export interface Lens { /** Metres, or the cab. */ focus?: number | 'cab'; /** Metres across the opening: 0.02 is a phone, 0.1 a portrait lens, 0.4 a toy town. */ open?: number }
/** A point: on the map, or carried along by the cab. `up` is metres above the ground there; on the map `y` may stand in its place, above Ordnance Datum. */
export type Spot = { at: [x: number, z: number]; up?: number; y?: number } | { ahead?: number; right?: number; up?: number };
/** Round the cab: degrees clockwise from behind it, so 90 is on its left side, 180 in front of it. */
export interface Round { turn: number; away: number; up: number }
export interface Key { /** Seconds from the beginning. */ t: number; from: Spot | { round: Round }; /** What it looks at, or which way: degrees, 0 north, clockwise, and up. */ to?: Spot | 'cab' | { heading: number; pitch?: number }; /** Vertical, degrees. */ fov?: number; roll?: number; focus?: number | 'cab'; open?: number }
export interface Framed { x: number; y: number; z: number; heading: number; pitch: number; roll: number; fov: number; near: number; lens: Lens | null }
export type Ground = (x: number, z: number, y: number) => number;
type P = [x: number, y: number, z: number];

/** How far on between two keys, for a share of the time between them. `through` never stops at a key on the way: that is worked out from the keys beside it. */
export type Ease = 'through' | 'inout' | 'in' | 'out' | 'linear';
export const eased = (e: Ease): { through: boolean; f: (k: number) => number } => ({ through: e === 'through', f: { through: (k: number) => k, linear: (k: number) => k, inout: (k: number) => k * k * k * (k * (k * 6 - 15) + 10), in: (k: number) => k * k * (2 - k), out: (k: number) => k * (1 + k - k * k) }[e] });

/** The cab as somebody in another car sees it: bumps, twitches and sudden turns come a little late and rounded off, but at an even speed nobody falls behind. */
export class Follow {
  private p: [number, number, number, number] | null = null; private v = [0, 0, 0, 0]; private was = [0, 0, 0];
  constructor(private readonly seconds: number) {}
  step(c: Pick<CabState, 'x' | 'y' | 'z' | 'heading'>, dt: number): { x: number; y: number; z: number; heading: number } {
    const { v } = this; if (!this.p || Math.hypot(c.x - this.p[0], c.z - this.p[2]) > 20 || this.seconds <= 0) { this.p = [c.x, c.y, c.z, c.heading]; v.fill(0); this.was = [c.x, c.y, c.z]; this.fresh = 8; return { x: c.x, y: c.y, z: c.z, heading: c.heading }; } const p = this.p;
    if (dt > 0) {
      const w = 2 / this.seconds, going = [(c.x - this.was[0]!) / dt, 0, (c.z - this.was[2]!) / dt, 0]; this.was = [c.x, c.y, c.z]; if (this.fresh > 0) { this.fresh--; v[0] = going[0]!; v[2] = going[2]!; }
      for (let i = 0; i < 4; i++) { const to = (i === 3 ? p[3] + wrapAngle(c.heading - p[3]) : [c.x, c.y, c.z][i]!) + going[i]! * this.seconds /* 2 v / w: what a spring falls behind */ - going[i]! * dt, e = Math.exp(-w * dt), d = p[i]! - to, q = (v[i]! + w * d) * dt; v[i] = (v[i]! - w * q) * e; p[i] = to + (d + q) * e; }
    } return { x: p[0], y: p[1], z: p[2], heading: p[3] };
  }
  private fresh = 8;
}

/** A smooth way through numbers at uneven times: slopes from the neighbours, none at the ends. */
function through(v: readonly number[], t: readonly number[], i: number, k: number): number {
  const slope = (j: number): number => (j <= 0 || j >= v.length - 1 ? 0 : (v[j + 1]! - v[j - 1]!) / (t[j + 1]! - t[j - 1]!)), h = t[i + 1]! - t[i]!, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * v[i]! + (k3 - 2 * k2 + k) * h * slope(i) + (3 * k2 - 2 * k3) * v[i + 1]! + (k3 - k2) * h * slope(i + 1);
}

/** `c` is the cab as the camera follows it, `cab` as it is. */
export function reckon(keys: readonly Key[], now: number, e: ReturnType<typeof eased>, c: { x: number; y: number; z: number; heading: number }, cab: { x: number; y: number; z: number }, ground: Ground): Framed {
  const t = keys.map((k) => k.t), n = keys.length, last = Math.max(0, n - 2); let i = 0; while (i < last && now >= t[i + 1]!) i++; const k = n < 2 ? 0 : e.f(Math.min(1, Math.max(0, (now - t[i]!) / Math.max(1e-6, t[i + 1]! - t[i]!))));
  const mix = (v: number[]): number => (n < 2 ? v[0]! : e.through ? through(v, t, i, k) : v[i]! + (v[i + 1]! - v[i]!) * k), all = (p: P[]): P => [mix(p.map((q) => q[0])), mix(p.map((q) => q[1])), mix(p.map((q) => q[2]))];
  const fx = forwardX(c.heading), fz = forwardZ(c.heading), spot = (s: Spot, up: number): P => { if ('at' in s) return [s.at[0], s.y ?? ground(s.at[0], s.at[1], c.y + 2) + (s.up ?? up), s.at[1]]; const a = s.ahead ?? 0, r = s.right ?? 0; return [c.x + fx * a - fz * r, c.y + (s.up ?? up), c.z + fz * a + fx * r]; };
  let from: P; const rounds = keys.map((q) => ('round' in q.from ? q.from.round : null));
  if (rounds.every((r) => r)) { const a = c.heading + Math.PI + (mix(rounds.map((r) => r!.turn)) * Math.PI) / 180, d = mix(rounds.map((r) => r!.away)); from = [c.x + forwardX(a) * d, c.y + mix(rounds.map((r) => r!.up)), c.z + forwardZ(a) * d]; }
  else from = all(keys.map((q) => { if (!('round' in q.from)) return spot(q.from, 1.6); const { turn, away, up } = q.from.round, a = c.heading + Math.PI + (turn * Math.PI) / 180; return [c.x + forwardX(a) * away, c.y + up, c.z + forwardZ(a) * away]; }));
  // Which way it looks goes from key to key as points do; a plain direction is a point a long way off.
  const to = all(keys.map((q, j) => { const w = q.to ?? 'cab'; if (w === 'cab') return [c.x, c.y + 0.9, c.z]; if (!('heading' in w)) return spot(w, 1); const p = 'round' in q.from ? from : spot(q.from, 1.6), h = (w.heading * Math.PI) / 180, v = ((w.pitch ?? 0) * Math.PI) / 180; void j; return [p[0] + forwardX(h) * Math.cos(v) * 60, p[1] + Math.sin(v) * 60, p[2] + forwardZ(h) * Math.cos(v) * 60]; }));
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2], focus = keys.map((q) => (typeof q.focus === 'number' ? q.focus : Math.max(0.5, Math.hypot(from[0] - cab.x, from[1] - cab.y - 0.9, from[2] - cab.z) - 1.2))), open = mix(keys.map((q) => q.open ?? 0));
  const low = from[1] - ground(from[0], from[2], from[1]);
  return { x: from[0], y: from[1], z: from[2], heading: Math.atan2(dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), roll: (mix(keys.map((q) => q.roll ?? 0)) * Math.PI) / 180, fov: mix(keys.map((q) => q.fov ?? 40)), near: low < 1 ? 0.08 : 0.12, lens: open > 1e-4 ? { focus: Math.max(0.3, mix(focus)), open } : null };
}
