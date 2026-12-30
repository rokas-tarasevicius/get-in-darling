import type { CabState } from '../../contracts';
import { HOUR, poseAt, trackOf, type Pose } from './convoy';
import { crossings, HALF, SIZE } from './places';
import { departures, services, type Service, type When } from './services';
import { along, onLane, type Track } from './track';

/**
 * Boats keep their timetable, and a cab is on a bridge for half a minute: left to chance, two crossings in three show no boat at all. So while the cab is still
 * behind the houses, where no one can see the water, the river looks up which minute of its hour would show this driver the most, and goes on from there.
 * What counts is what the camera behind the cab has in the picture. A boat close by is under the deck or behind the parapet: she comes into view fifty metres out.
 */
type Size = readonly [length: number, width: number, height: number];
type Where = Pick<CabState, 'x' | 'z' | 'heading'>;
/** Metres to the middle of the river. */
export function away(x: number, z: number): number { const { p } = onLane('up', along('up', x, z)); return Math.hypot(p[0] - x, p[1] - z); }
/** Nearer than `NEAR` metres to the middle one may see water; beyond `HIDDEN` the houses are in the way. */
export const NEAR = 380, HIDDEN = 430;
/** Metres per second of a cab in traffic, seconds between two looks, how many looks, the first of them, and how many minutes of the hour to choose from. */
const DRIVE = 9.5, LOOK = 3, LOOKS = 14, FIRST = -3, CHOICE = 90;
/** The cab may be early or late by so many seconds, and how much that counts. */
const LATE = [[-5, 0.7], [0, 1], [7, 0.8], [15, 0.5]] as const;

/** A driver's place and the way he looks, metres from him to the parapet or river wall on his left and right, and from the road down to the water at half tide. */
export interface Eye { x: number; z: number; fx: number; fz: number; left: number; right: number; drop: number }
/** The camera: metres behind the cab, above the road; the top of a parapet above the road; and half the width of the picture at one metre. */
const BACK = 6, UP = 3.4, TOP = 1.3, WIDE = 0.9;
/** Radians a boat takes up in the picture. 0 when the deck, the parapet or the edge of the picture hides her. */
export function sight(e: Eye, level: number, x: number, z: number, heading: number, length: number, width: number, height: number): number {
  const dx = x - e.x, dz = z - e.z, f = dx * e.fx + dz * e.fz + BACK, r = dz * e.fx - dx * e.fz, a = Math.abs(r); if (f < 15 || f > 450 || a > WIDE * f) return 0;
  if (a < ((r < 0 ? e.left : e.right) * (UP + e.drop - level - height * 0.6)) / (UP - TOP)) return 0; const s = Math.sin(heading), c = -Math.cos(heading), d = Math.hypot(f, a), u = (dx * s + dz * c) / d; return (length * Math.sqrt(Math.max(0, 1 - u * u)) + width * Math.abs(u)) / d;
}

/** Where a cab will probably be `t` seconds from now, and how many seconds it needs to the bridge it is heading for: 0 on a bridge, or when it follows the bank. */
export interface Way { at(t: number): Eye; eta: number }
/** On along the bank, or to the nearest bridge and across. */
export function drive(c: Where): Way {
  const hx = Math.sin(c.heading), hz = -Math.cos(c.heading), from = along('up', c.x, c.z), { p, t: way } = onLane('up', from), same = hx * way[0] + hz * way[1], off = (c.z - p[1]) * way[0] - (c.x - p[0]) * way[1], bank = Math.hypot(p[0] - c.x, p[1] - c.z) < 215;
  let best: [number, number, number, number, string] | null = null, near = 420, on = 0; for (const [name, ax, az, bx, bz] of crossings) {
    const L = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / L, tz = (bz - az) / L, s = (c.x - ax) * tx + (c.z - az) * tz, side = Math.abs((c.z - az) * tx - (c.x - ax) * tz);
    if (s > 0 && s < L && side < 25) { best = hx * tx + hz * tz > 0 ? [ax, az, bx, bz, name] : [bx, bz, ax, az, name]; near = 0; on = best[0] === ax ? s : L - s; break; }
    const a = Math.hypot(c.x - ax, c.z - az), b = Math.hypot(c.x - bx, c.z - bz); if (Math.min(a, b) < near) { near = Math.min(a, b); best = a < b ? [ax, az, bx, bz, name] : [bx, bz, ax, az, name]; }
  }
  const wall = { left: 14, right: 14, drop: 5.5 }; if (bank && near > 0 && (!best || Math.abs(same) > 0.8)) { const dir = Math.sign(same); return { eta: 0, at: (t) => { const q = onLane('up', from + dir * DRIVE * t); return { x: q.p[0] - q.t[1] * off, z: q.p[1] + q.t[0] * off, fx: q.t[0] * dir, fz: q.t[1] * dir, ...wall }; } }; }
  if (!best) return { eta: 0, at: (t) => ({ x: c.x + hx * DRIVE * t, z: c.z + hz * DRIVE * t, fx: hx, fz: hz, ...wall }) };
  const [ax, az, bx, bz, name] = best, L = Math.hypot(bx - ax, bz - az), fx = (bx - ax) / L, fz = (bz - az) / L, half = HALF[name] ?? 12; return { eta: near / DRIVE, at: (t) => { const s = on - near + t * DRIVE; return { x: ax + fx * s, z: az + fz * s, fx, fz, left: Math.min(half - 3, 10), right: Math.max(half + 3, 2 * half - 10), drop: 11 }; } };
}

/** Looks through the hour a few minutes at a time, so that no single moment has to do it all. */
export class Appointment {
  private readonly eyes: { e: Eye; weight: number }[][]; private readonly out: { begin: number; track: Track; size: Size }[]; private k = 0; private most = 0; private big = new Float64Array(0); private all = new Float64Array(0); private readonly pose: Pose = { x: 0, z: 0, h: 0, speed: 0, turn: 0 }; private readonly eta: number;
  /** How many seconds to put the timetable on, so that this cab sees boats. 0 when it does anyway, or when nothing sails. */ later = 0;
  constructor(c: Where, private readonly now: number, w: When, private readonly level: number) {
    const way = drive(c); this.eta = way.eta; this.eyes = Array.from({ length: LOOKS }, (_, i) => LATE.map(([late, weight]) => ({ e: way.at(way.eta + FIRST + i * LOOK - late), weight })));
    this.out = services.filter((s) => s.sails(w)).flatMap((s) => { const [l, b, h] = SIZE[s.kind], size: Size = [l * (s.tow ? 1.7 : 1), b, h]; return (departures[s.id] ?? []).map(([begin, more]) => ({ begin, track: trackOf(s, more), size })); });
  }
  /** By the river's own clock: when the cab ought to be on the bridge. */ get due(): number { return this.now + this.later + this.eta; }
  /** Looks at the next few. True when it has made up its mind. */
  ask(few = CHOICE): boolean {
    for (; few > 0 && this.k < CHOICE; few--, this.k++) { const later = (this.k * HOUR) / CHOICE, sum = this.show(later); if (sum > this.most * 1.08 + 0.02) { this.most = sum; this.later = later; } } return this.k >= CHOICE;
  }
  /** What the driver would see, look by look: the largest boat in the picture counts most, more of them a little. */
  private show(later: number): number {
    const { eyes, pose } = this, n = LATE.length, big = (this.big = new Float64Array(LOOKS * n)), all = (this.all = new Float64Array(LOOKS * n)), start = this.now + later + this.eta + FIRST, half = (LOOKS * LOOK) / 2, mid = eyes[LOOKS >> 1][1].e;
    for (const { begin, track, size } of this.out) for (let q = ((((start - begin) % HOUR) + HOUR) % HOUR) - HOUR; q < track.seconds; q += HOUR) {
      if (q + 2 * half < 0) continue; poseAt(track, Math.max(0, Math.min(track.seconds, q + half)), pose); if (Math.hypot(pose.x - mid.x, pose.z - mid.z) < 850) this.watch(track, q, size, big, all);
    } return this.sum(big, all);
  }
  /** One boat, look by look: she is `q` seconds into her journey at the first. */
  private watch(track: Track, q: number, [l, b, h]: Size, big: Float64Array, all: Float64Array): void {
    const { eyes, pose } = this, n = LATE.length; for (let i = 0; i < LOOKS; i++) {
      const t = q + i * LOOK; if (t < 0 || t > track.seconds) continue; poseAt(track, t, pose);
      for (let k = 0; k < n; k++) { const v = sight(eyes[i][k].e, this.level, pose.x, pose.z, pose.h, l, b, h), o = i * n + k; if (v > 0.02) { all[o] += Math.min(0.3, v); big[o] = Math.max(big[o], v); } }
    }
  }
  private sum(big: Float64Array, all: Float64Array): number { let sum = 0; for (let o = 0; o < big.length; o++) sum += LATE[o % LATE.length][1] * (Math.min(1, big[o] / 0.12) + 0.4 * Math.min(1, Math.max(0, all[o] - big[o]) / 0.25)); return sum; }

  /** To be called once the choice is made: counts what there is to see then, before guests are asked. */
  settle(): void { this.most = this.show(this.later); }
  /** When a boat without a timetable would have to be how far on her journey: seconds at the river's time `now`, the best first, and only what is worth it. */
  invite(s: Service, now: number): { t: number; accept: () => void }[] {
    const track = trackOf(s), size = [SIZE[s.kind][0], SIZE[s.kind][1], SIZE[s.kind][2]] as Size, mid = this.eyes[LOOKS >> 1][1].e, wait = this.due + FIRST - now, out: { t: number; gain: number; accept: () => void }[] = [];
    for (let q = Math.max(0, wait); q < track.seconds; q += 6) {
      poseAt(track, Math.min(track.seconds, q + (LOOKS * LOOK) / 2), this.pose); const far = Math.hypot(this.pose.x - mid.x, this.pose.z - mid.z); if (far > 500) { q += Math.max(0, Math.floor((far - 500) / s.speed / 6 - 1) * 6); continue; }
      const big = this.big.slice(), all = this.all.slice(); this.watch(track, q, size, big, all); const sum = this.sum(big, all); if (sum - this.most > 3) out.push({ t: q - wait, gain: sum - this.most, accept: () => { this.big = big; this.all = all; this.most = sum; } });
    } return out.sort((a, b) => b.gain - a.gain).slice(0, 10);
  }
}
