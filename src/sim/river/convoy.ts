import type { BoatKind } from '../../contracts/river';
import { SIZE } from './places';
import { legsOf, type Service } from './services';
import { buildTrack, when, type Track } from './track';

/** Seconds of playing time after which the timetable starts again. */
export const HOUR = 3600;
/** Where the barges hang: metres behind the tug and to the side. They follow in her wake. */
export function towed(s: Pick<Service, 'tow' | 'kind'>): { kind: BoatKind; back: number; side: number }[] { return (s.tow ?? []).map((kind, i) => ({ kind, back: SIZE[s.kind][0] / 2 + 22 + SIZE[kind][0] * (0.5 + (i >> 1) * 1.06), side: (i & 1 ? 1 : -1) * (SIZE[kind][1] / 2 + 0.25) })); }

const tracks = new Map<string, Track>();
export function trackOf(s: Service, more = 0): Track { const key = `${s.id}/${more}`; let t = tracks.get(key); if (!t) tracks.set(key, (t = buildTrack(s.kind, s.speed, legsOf(s, more), s.tow?.length ?? 0))); return t; }

export interface Pose { x: number; z: number; h: number; speed: number; turn: number }
/** Where she is `t` seconds after setting out, or, with `back`, where a barge that many metres behind her is. */
export function poseAt(k: Track, t: number, out: Pose, back = 0, side = 0): Pose {
  let q = Math.max(0, Math.min(k.seconds - 1e-6, t)), slow = 1; if (back) { const i = Math.floor(q), s = k.s[i] + (k.s[i + 1] - k.s[i]) * (q - i); q = when(k, s - back, q); if (s < back) { const h = k.h[0]; out.x = k.x[0] - Math.sin(h) * (back - s); out.z = k.z[0] + Math.cos(h) * (back - s); q = 0; slow = -1; } }
  const i = Math.floor(q), f = q - i, h = k.h[i] + (k.h[i + 1] - k.h[i]) * f; if (slow > 0) { out.x = k.x[i] + (k.x[i + 1] - k.x[i]) * f; out.z = k.z[i] + (k.z[i + 1] - k.z[i]) * f; }
  out.h = h; out.speed = k.s[i + 1] - k.s[i]; out.turn = k.h[i + 1] - k.h[i]; if (side) { out.x += Math.cos(h) * side; out.z += Math.sin(h) * side; } return out;
}
/** Hulls of one journey every so many seconds, for the timetable and the tests. */
export interface Body { x: Float32Array; z: Float32Array; h: Float32Array; l: number; w: number }
export function bodies(s: Service, every: number, more = 0): Body[] {
  const k = trackOf(s, more), n = Math.floor(k.seconds / every), p: Pose = { x: 0, z: 0, h: 0, speed: 0, turn: 0 };
  return [{ kind: s.kind, back: 0, side: 0 }, ...towed(s)].map((q) => { const b: Body = { x: new Float32Array(n), z: new Float32Array(n), h: new Float32Array(n), l: SIZE[q.kind][0], w: SIZE[q.kind][1] }; for (let i = 0; i < n; i++) { poseAt(k, i * every, p, q.back, q.side); b.x[i] = p.x; b.z[i] = p.z; b.h[i] = p.h; } return b; });
}
/** Metres of water between two hulls, each taken as a straight line with a width. */
export function gap(a: Body, i: number, b: Body, j: number): number {
  const ax = a.x[i], az = a.z[i], bx = b.x[j], bz = b.z[j]; if (Math.abs(ax - bx) + Math.abs(az - bz) > a.l + b.l + 20) return 99;
  const ha = a.h[i], hb = b.h[j], la = a.l / 2 - a.w / 2, lb = b.l / 2 - b.w / 2; let best = 99;
  for (let u = -1; u <= 1; u += 0.25) for (let v = -1; v <= 1; v += 0.25) best = Math.min(best, Math.hypot(ax + Math.sin(ha) * la * u - bx - Math.sin(hb) * lb * v, az - Math.cos(ha) * la * u - bz + Math.cos(hb) * lb * v)); return best - (a.w + b.w) / 2;
}
