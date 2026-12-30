import { Surface, headingOf, wrapAngle, type GroundHit, type Heading, type SimMap, type Solid } from '../../contracts';
import { CAB } from '../vehicle/spec';
import { archway } from './arches';

/** Metres between path points. */
export const STEP = 0.5;
/** From the rear axle forward to the middle of the cab and to its nose, back to its tail, and from its centre line to its side. */
export const MID = -CAB.rear, NOSE = MID + CAB.length / 2, TAIL = CAB.length / 2 - MID, HALF = CAB.width / 2;
/** Sharpest bend to plan on normal lock: 4.3 m radius at the rear axle, which leaves some lock for corrections. */
export const BEND = 1 / 4.3;

export interface Pose { x: number; z: number; heading: Heading }
export interface Line { n: number; x: Float64Array; y: Float64Array; z: Float64Array }
/**
 * A line for the middle of the rear axle, points `STEP` apart. A car turns about its rear axle, so the tangent `h` of this line (unwrapped) is
 * where the cab points and its curvature `k` (right positive) is the steering it needs. `room` is the least space to anything solid.
 */
export interface Path extends Line { h: Float64Array; k: Float64Array; room: Float64Array }

export const newLine = (n: number): Line => ({ n, x: new Float64Array(n), y: new Float64Array(n), z: new Float64Array(n) });
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10));
export const kerbed = (s: Surface): boolean => s === Surface.Pavement || s === Surface.Plaza || s === Surface.Grass || s === Surface.Water;

/** Even spacing along x,y,z triples, measured in plan. The last point is kept, so the spacing is a little off `STEP`. */
export function resample(p: ArrayLike<number>): Line {
  let len = 0; for (let i = 3; i < p.length; i += 3) len += Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]);
  const n = Math.max(2, Math.round(len / STEP) + 1), out = newLine(n), gap = len / (n - 1);
  let i = 3, at = 0, seg = Math.hypot(p[3] - p[0], p[5] - p[2]);
  for (let k = 0; k < n; k++) {
    const want = k * gap; while (at + seg < want && i + 3 < p.length) { at += seg; i += 3; seg = Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]); }
    const f = seg > 0 ? Math.min(1, (want - at) / seg) : 0; out.x[k] = p[i - 3] + (p[i] - p[i - 3]) * f; out.y[k] = p[i - 2] + (p[i + 1] - p[i - 2]) * f; out.z[k] = p[i - 1] + (p[i + 2] - p[i - 1]) * f;
  }
  return out;
}

/** Nearest point of a line to (x, z) between two indexes. */
export function nearest(l: Line, x: number, z: number, from = 0, to = l.n - 1, stride = 1): number {
  let best = clamp(from, 0, l.n - 1), d = Infinity;
  for (let i = Math.max(0, from); i <= Math.min(l.n - 1, to); i += stride) { const dx = l.x[i] - x, dz = l.z[i] - z, q = dx * dx + dz * dz; if (q < d) { d = q; best = i; } }
  return stride > 1 ? nearest(l, x, z, best - stride, best + stride) : best;
}
/** The same, but -1 when it is further than about `reach` metres away. Most things near a road are, and this finds that out in a tenth of the time. */
export function nearby(l: Line, x: number, z: number, from: number, to: number, reach: number): number {
  let best = -1, d = (reach + 2.6) ** 2; for (let i = from; i <= to; i += 10) { const dx = l.x[i] - x, dz = l.z[i] - z, q = dx * dx + dz * dz; if (q < d) { d = q; best = i; } }
  return best < 0 ? -1 : nearest(l, x, z, Math.max(from, best - 9), Math.min(to, best + 9));
}
export const headingAt = (l: Line, i: number): Heading => { const a = Math.max(0, Math.min(l.n - 2, i - 1)), b = Math.min(l.n - 1, Math.max(a + 1, i + 1)); return headingOf(l.x[b] - l.x[a], l.z[b] - l.z[a]); };

/**
 * How far the cab could move sideways before its wheels meet a kerb (`l` and `r`) or its body something solid (`wl` and `wr`), at most `LOOK`,
 * for the back half and the front half. `u` is how far ahead of the back axle the tight spot of each half is. `left` and `right` are the least
 * of all that, keeping an extra 10 cm from solid things, `solid` the least space to those, and `gap` how much wider than the cab the way between
 * them is.
 */
export interface Room { left: number; right: number; solid: number; gap: number; /** Something was left out because the street runs through it. */ arch: boolean; l: [number, number]; r: [number, number]; wl: [number, number]; wr: [number, number]; u: [number, number] }
export const newRoom = (): Room => ({ left: 0, right: 0, solid: 0, gap: 0, arch: false, l: [0, 0], r: [0, 0], wl: [0, 0], wr: [0, 0], u: [0, 0] });
const LOOK = 0.6, AXLES = [0, CAB.wheelbase], TYRE = (CAB.track + CAB.tyreWidth) / 2, REACH = CAB.length / 2 + 0.25, hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.None, edge: -1 };
/** What one solid thing leaves free: left of the back half and the front half, right of each, and where its closest point is. */
const side = new Float64Array(6);
/** Solids near the last place looked at. Paths are walked a step at a time, so the same list does for several steps. */
let around: Solid[] = [], aroundMap: SimMap | null = null, aroundX = 0, aroundZ = 0;
const solidsBy = (map: SimMap, x: number, z: number): Solid[] => {
  if (map !== aroundMap || Math.abs(x - aroundX) > 1.2 || Math.abs(z - aroundZ) > 1.2) { around = map.solidsNear(x, z, 5); aroundMap = map; aroundX = x; aroundZ = z; for (const f of [...fenceOf(map), ...standing]) if (f.minX < x + 5 && f.maxX > x - 5 && f.minZ < z + 5 && f.maxZ > z - 5) around.push(f); }
  return around;
};
/** Vehicles to treat as solid while a path round them is being shaped. */
let standing: Solid[] = [];
export const roundThese = <T>(boxes: readonly { x: number; y: number; z: number; heading: number; length: number; width: number }[], shape: () => T): T => {
  standing = boxes.map((b, i) => { const s = Math.sin(b.heading), c = Math.cos(b.heading), l = b.length / 2, w = b.width / 2, ring = Float32Array.from([[l, -w], [-l, -w], [-l, w], [l, w]].flatMap(([a, d]) => [b.x + s * a + c * d, b.z - c * a + s * d])), r = Math.hypot(l, w); return { id: -100 - i, kind: 'parked', ring, minY: b.y - 1, maxY: b.y + 2, minX: b.x - r, maxX: b.x + r, minZ: b.z - r, maxZ: b.z + r } as Solid; });
  aroundMap = null; try { return shape(); } finally { standing = []; aroundMap = null; }
};
const fences = new WeakMap<SimMap, Solid[]>();
/** The edge of the playable world is a wall too. */
const fenceOf = (map: SimMap): Solid[] => {
  let f = fences.get(map); if (f) return f; const p = map.playable;
  f = p.length < 3 ? [] : p.map((a, i) => { const b = p[(i + 1) % p.length]; return { id: -1 - i, kind: 'wall', ring: Float32Array.of(a.x, a.z, b.x, b.z), minY: -1e9, maxY: 1e9, minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z) } as Solid; }); fences.set(map, f); return f;
};
/** Looks to each side of a cab whose back axle is at (x, z). For `solids` only it is a good deal quicker, and picky about archways; for `shaping` a path it leaves out whatever the street runs through. */
export function roomAt(map: SimMap, x: number, y: number, z: number, h: Heading, out: Room, what: 'all' | 'solids' | 'shaping' = 'all'): Room {
  const s = Math.sin(h), c = Math.cos(h), { l, r, wl, wr, u } = out; l[0] = l[1] = r[0] = r[1] = wl[0] = wl[1] = wr[0] = wr[1] = LOOK; u[0] = 0; u[1] = CAB.wheelbase; out.arch = false;
  if (what !== 'solids') for (let k = 0; k < 2; k++) {
    const ax = x + s * AXLES[k], az = z - c * AXLES[k]; if (kerbed(map.ground(ax, az, y, hit).surface)) continue; // already up a kerb here: nothing to keep clear of
    for (let way = -1; way < 2; way += 2) for (let q = LOOK; ; q -= 0.15) { const b = way * (TYRE + q); if (q > -0.4 && kerbed(map.ground(ax + c * b, az + s * b, y, hit).surface)) continue; if (way < 0) l[k] = q; else r[k] = q; break; }
  }
  const mx = x + s * MID, mz = z - c * MID;
  for (const o of solidsBy(map, mx, mz)) {
    if (o.minX > mx + 3.3 || o.maxX < mx - 3.3 || o.minZ > mz + 3.3 || o.maxZ < mz - 3.3 || o.maxY < y + 0.2 || o.minY > y + CAB.height) continue;
    const p = o.ring; let a0 = (p[p.length - 2] - mx) * s - (p[p.length - 1] - mz) * c, b0 = (p[p.length - 2] - mx) * c + (p[p.length - 1] - mz) * s; side.fill(LOOK); side[4] = 0; side[5] = CAB.wheelbase;
    for (let i = 0; i < p.length; i += 2) {
      const pa = a0, pb = b0; a0 = (p[i] - mx) * s - (p[i + 1] - mz) * c; b0 = (p[i] - mx) * c + (p[i + 1] - mz) * s; const da = a0 - pa, db = b0 - pb;
      for (let k = 0; k < 2; k++) {
        const from = k ? 0 : -REACH, to = k ? REACH : 0; if ((pa > to && a0 > to) || (pa < from && a0 < from)) continue;
        let t0 = 0, t1 = 1; if (Math.abs(da) > 1e-9) { const v = (from - pa) / da, w = (to - pa) / da; t0 = Math.max(0, Math.min(v, w)); t1 = Math.min(1, Math.max(v, w)); }
        const q0 = pb + db * t0, q1 = pb + db * t1, left = q0 + q1 < 0, near = left === q0 > q1 ? t0 : t1, f = Math.min(LOOK, Math.abs(left ? Math.max(q0, q1) : Math.min(q0, q1)) * ((left ? Math.max(q0, q1) < 0 : Math.min(q0, q1) > 0) ? 1 : -1) - HALF), at = left ? k : 2 + k;
        if (f < side[at]) { if (f < Math.min(side[k], side[2 + k])) side[4 + k] = MID + pa + da * near; side[at] = f; }
      }
    }
    const least = Math.min(side[0], side[1], side[2], side[3]); if (least >= LOOK) continue; if (least < 0.1 && archway(map, o, mx, y, mz, h, what === 'shaping' ? Infinity : what === 'solids' ? 0.6 : 1.3)) { out.arch = true; continue; }
    for (let k = 0; k < 2; k++) { if (Math.min(side[k], side[2 + k]) < Math.min(wl[k], wr[k])) u[k] = side[4 + k]; wl[k] = Math.min(wl[k], side[k]); wr[k] = Math.min(wr[k], side[2 + k]); }
  }
  const a = Math.min(wl[0], wl[1]), b = Math.min(wr[0], wr[1]); out.solid = Math.min(a, b); out.gap = a + b; out.left = Math.min(l[0], l[1], a < LOOK ? a - 0.1 : LOOK); out.right = Math.min(r[0], r[1], b < LOOK ? b - 0.1 : LOOK); return out;
}

/** Least squares on a line of points where each only leans on its neighbours: five diagonals, the same for x and z, solved in one pass. */
class Bands {
  private readonly a0: Float64Array; private readonly a1: Float64Array; private readonly a2: Float64Array; private readonly x: Float64Array; private readonly z: Float64Array;
  constructor(private readonly n: number) { [this.a0, this.a1, this.a2, this.x, this.z] = Array.from({ length: 5 }, () => new Float64Array(n)); }
  clear(): void { this.a0.fill(0); this.a1.fill(0); this.a2.fill(0); this.x.fill(0); this.z.fill(0); }
  /** Point i should be at (x, z). */ at(i: number, w: number, x: number, z: number): void { this.a0[i] += w; this.x[i] += w * x; this.z[i] += w * z; }
  /** The line should not bend at i. */
  straight(i: number, w: number): void { const { a0, a1, a2 } = this; a0[i - 1] += w; a0[i] += 4 * w; a0[i + 1] += w; a1[i - 1] -= 2 * w; a1[i] -= 2 * w; a2[i - 1] += w; }
  /** The second difference at i should be (x, z). */
  bend(i: number, w: number, x: number, z: number): void { this.straight(i, w); x *= w; z *= w; this.x[i - 1] += x; this.x[i] -= 2 * x; this.x[i + 1] += x; this.z[i - 1] += z; this.z[i] -= 2 * z; this.z[i + 1] += z; }
  /** A spot `c` double steps ahead of point i along the line should be at (x, z): somewhere on the cab, when i is its back axle. */
  ahead(i: number, c: number, w: number, x: number, z: number): void { const { a0, a1, a2 } = this, q = w * c; a0[i - 1] += q * c; a0[i] += w; a0[i + 1] += q * c; a1[i - 1] -= q; a1[i] += q; a2[i - 1] -= q * c; this.x[i - 1] -= q * x; this.x[i] += w * x; this.x[i + 1] += q * x; this.z[i - 1] -= q * z; this.z[i] += w * z; this.z[i + 1] += q * z; }
  solve(p: Line): void {
    const { n, a0: d, a1: e, a2: f, x, z } = this; // factors replace the matrix as it goes
    for (let i = 0; i < n; i++) {
      const e1 = i > 0 ? e[i - 1] : 0, f2 = i > 1 ? f[i - 2] : 0, d1 = i > 0 ? d[i - 1] : 0, f1 = i > 0 ? f[i - 1] : 0; d[i] -= e1 * e1 * d1 + (i > 1 ? f2 * f2 * d[i - 2] : 0); e[i] = i < n - 1 ? (e[i] - f1 * d1 * e1) / d[i] : 0; f[i] = i < n - 2 ? f[i] / d[i] : 0;
      if (i > 0) { x[i] -= e1 * x[i - 1]; z[i] -= e1 * z[i - 1]; } if (i > 1) { x[i] -= f2 * x[i - 2]; z[i] -= f2 * z[i - 2]; }
    }
    for (let i = n - 1; i >= 0; i--) { p.x[i] = x[i] / d[i] - (i < n - 1 ? e[i] * p.x[i + 1] : 0) - (i < n - 2 ? f[i] * p.x[i + 2] : 0); p.z[i] = z[i] / d[i] - (i < n - 1 ? e[i] * p.z[i + 1] : 0) - (i < n - 2 ? f[i] * p.z[i + 2] : 0); }
  }
}
const bendAt = (p: Line, i: number): number => wrapAngle(headingOf(p.x[i + 1] - p.x[i], p.z[i + 1] - p.z[i]) - headingOf(p.x[i] - p.x[i - 1], p.z[i] - p.z[i - 1])) / (0.5 * Math.hypot(p.x[i + 1] - p.x[i - 1], p.z[i + 1] - p.z[i - 1]) || 1);

export interface Shape { /** Points at each end that must not move. */ pinStart: number; pinEnd: number; /** How far from a kerb or wall to keep the tyres, and how many points before the end may go closer because the cab is pulling in. */ margin: number; near: number; /** Length over which corners are rounded off, metres. */ round: number }

/**
 * Turns a line for the middle of the cab into one the rear axle can follow: the way a trailer hung from the middle would run, smoothed so the
 * steering turns gradually, never sharper than `BEND`, and kept clear of kerbs and walls.
 */
export function shapePath(map: SimMap, mid: Line, first: Heading, o: Shape): Path {
  const n = mid.n, q = newLine(n), p = newLine(n), w = new Float64Array(n).fill(1), lam = new Float64Array(n), room = new Float64Array(n).fill(LOOK), tight = new Uint8Array(n), r = newRoom();
  let rx = mid.x[0] - Math.sin(first) * MID, rz = mid.z[0] + Math.cos(first) * MID;
  for (let i = 0; i < n; i++) {
    const dx = mid.x[i] - rx, dz = mid.z[i] - rz, l = Math.hypot(dx, dz) || 1; rx = q.x[i] = mid.x[i] - (dx / l) * MID; rz = q.z[i] = mid.z[i] - (dz / l) * MID; q.y[i] = p.y[i] = mid.y[i];
    if (i < o.pinStart || i >= n - o.pinEnd) w[i] = PIN;
  }
  for (let i = 0; i < n; i++) { // corners are rounded over a short length, straights over a long one that irons out wobbles in the map
    const turn = Math.abs(wrapAngle(headingAt(q, Math.min(n - 2, i + 14)) - headingAt(q, Math.max(1, i - 14)))), l = o.round + (5 - o.round) * (1 - ease(turn / 0.55)); lam[i] = (l / STEP) ** 4;
  }
  const bands = new Bands(n); for (let i = 0; i < n; i++) { bands.at(i, w[i], q.x[i], q.z[i]); if (i && i < n - 1) bands.straight(i, lam[i]); } bands.solve(p);
  for (let i = 1; i < n - 1; i++) {
    let bad = Math.abs(bendAt(p, i)) > BEND; if (i & 1) { roomAt(map, p.x[i], p.y[i], p.z[i], headingAt(p, i), r, 'shaping'); bad ||= Math.min(r.left, r.right) < (i >= n - o.near ? CLOSE : o.margin); room[i] = room[i + 1] = roomy(r.arch ? roomAt(map, p.x[i], p.y[i], p.z[i], headingAt(p, i), r) : r); }
    if (bad) tight.fill(1, Math.max(0, i - 20), i + 21);
  }
  for (let i = 0; i < n; i++) if (tight[i]) { let e = i; while (e < n && tight[e]) e++; if (e - i > 8) squeeze(map, q, p, w, lam, room, i, e, o); i = e; }
  const h = new Float64Array(n), k = new Float64Array(n);
  for (let i = 0; i < n; i++) h[i] = i ? h[i - 1] + wrapAngle(headingAt(p, i) - h[i - 1]) : headingAt(p, 0); for (let i = 1; i < n - 1; i++) k[i] = bendAt(p, i); k[0] = k[1]; k[n - 1] = k[n - 2];
  return even({ ...p, h, k, room });
}
/** Weight that nails a point down, and the gap to a kerb when pulling in beside it. */
const PIN = 400, CLOSE = 0.05;
/** Room to insist on beside solid things when there is not enough for everything, metres. */
const WALL = 0.2;
/** Room as it matters for speed: a wheel up a kerb is taken as gently as a tight gap. */
const roomy = (r: Room): number => (Math.min(r.l[0], r.l[1], r.r[0], r.r[1]) < -0.04 ? Math.min(0.08, r.solid) : r.solid);

/** Something pressing on one half of the cab at point i: the spot `c` double steps ahead must stay between `lo` and `hi` across the path. `vx`, `vz` is what it has been pushed so far. */
interface Hold { i: number; c: number; nx: number; nz: number; lo: number; hi: number; vx: number; vz: number }
/** The tight stretch from `i0` to `i1`: the straightest line that respects the steering lock, the kerbs and the walls, by alternating projections (ADMM). */
function squeeze(map: SimMap, q: Line, p: Line, w0: Float64Array, lam: Float64Array, room: Float64Array, i0: number, i1: number, o: Shape): void {
  const n = i1 - i0, l = newLine(n), ux = new Float64Array(n), uz = new Float64Array(n), r = newRoom(), bands = new Bands(n), held: (Hold | undefined)[] = [], gaps = new Float64Array(n).fill(LOOK), snug = new Float64Array(n).fill(LOOK); let holds: Hold[] = [];
  for (let i = 0; i < n; i++) { l.x[i] = p.x[i0 + i]; l.z[i] = p.z[i0 + i]; }
  const pinned = (i: number): boolean => (i < 3 && i0 > 0) || (i >= n - 3 && i1 < p.n) || w0[i0 + i] === PIN;
  for (let turn = 0, look = 0; turn < 60; turn++) {
    if (turn === look) { // feel for kerbs and walls again, now that the line has moved
      let off = 0; holds = [];
      for (let i = 1; i < n - 1; i++) {
        off = Math.max(off, Math.abs(bendAt(l, i)) / BEND - 1.03); if (pinned(i)) continue; const h = headingAt(l, i), nx = Math.cos(h), nz = Math.sin(h), at = nx * l.x[i] + nz * l.z[i], m = i0 + i >= p.n - o.near ? CLOSE : o.margin; roomAt(map, l.x[i], p.y[i0 + i], l.z[i], h, r, 'shaping'); gaps[i] = r.gap / 2; const body = Math.min(m + 0.1, Math.max(0.02, snug[i]));
        for (let k = 0; k < 2; k++) {
          const slot = i * 2 + k, was = held[slot], wl = r.wl[k], wr = r.wr[k], tie = !!was; if (!tie && r.l[k] >= LOOK && r.r[k] >= LOOK && wl >= LOOK && wr >= LOOK) continue; // once something has been in the way the line may only creep back towards it, or it would bounce in and out for ever
          let lo = Math.max(tie || r.l[k] < LOOK ? at + m - r.l[k] : -Infinity, tie || wl < LOOK ? at + body - wl : -Infinity), hi = Math.min(tie || r.r[k] < LOOK ? at - m + r.r[k] : Infinity, tie || wr < LOOK ? at - body + wr : Infinity);
          if (lo > hi) { const least = Math.min(WALL, body), a = wl < LOOK ? at + least - wl : -Infinity, b = wr < LOOK ? at - least + wr : Infinity; lo = hi = a > b ? (a + b) / 2 : clamp((lo + hi) / 2, a, b); } // no room for everything: better a wheel up the kerb than paint on a car
          off = Math.max(off, lo - at - 0.03, at - hi - 0.03);
          const c = clamp(r.u[k], -TAIL, NOSE) / (Math.hypot(l.x[i + 1] - l.x[i - 1], l.z[i + 1] - l.z[i - 1]) || 1), hold = was ?? { i, c, nx, nz, lo, hi, vx: 0, vz: 0 }; hold.c = c; hold.nx = nx; hold.nz = nz; hold.lo = lo; hold.hi = hi; held[slot] = hold; holds.push(hold);
        }
      }
      // Between two tight gaps, going straight beats weaving about for elbow room that will be gone again in a moment.
      for (let i = 0; i < n; i++) { let g = LOOK; for (let j = Math.max(0, i - 14); j <= Math.min(n - 1, i + 14); j++) if (gaps[j] < g) g = gaps[j]; snug[i] = g; }
      if (turn && off <= 0) break; look += 3 + (turn >> 2);
    }
    bands.clear();
    for (let i = 0; i < n; i++) { const pin = pinned(i), nail = w0[i0 + i] === PIN; bands.at(i, pin ? PIN : 1, pin && !nail ? p.x[i0 + i] : q.x[i0 + i], pin && !nail ? p.z[i0 + i] : q.z[i0 + i]); }
    for (let i = 1; i < n - 1; i++) {
      const ax = l.x[i - 1] - 2 * l.x[i] + l.x[i + 1] + ux[i], az = l.z[i - 1] - 2 * l.z[i] + l.z[i + 1] + uz[i], m = Math.hypot(ax, az), most = (BEND * ((l.x[i + 1] - l.x[i - 1]) ** 2 + (l.z[i + 1] - l.z[i - 1]) ** 2)) / 4, f = m > most ? most / m : 1; ux[i] = ax * (1 - f); uz[i] = az * (1 - f);
      const w = lam[i0 + i]; bands.straight(i, w); bands.bend(i, w, ax * f - ux[i], az * f - uz[i]);
    }
    for (const v of holds) { const { i, c, nx, nz } = v, ax = l.x[i] + c * (l.x[i + 1] - l.x[i - 1]) + v.vx, az = l.z[i] + c * (l.z[i + 1] - l.z[i - 1]) + v.vz, at = nx * ax + nz * az, f = clamp(at, v.lo, v.hi) - at; v.vx = -nx * f; v.vz = -nz * f; bands.ahead(i, c, HOLD, ax + nx * f - v.vx, az + nz * f - v.vz); }
    bands.solve(l);
  }
  for (let i = 0; i < n; i++) { p.x[i0 + i] = l.x[i]; p.z[i0 + i] = l.z[i]; if (i && i < n - 1) room[i0 + i] = roomy(roomAt(map, l.x[i], p.y[i0 + i], l.z[i], headingAt(l, i), r)); }
}
/** How stiffly kerbs and walls hold the line while it is being worked out. */
const HOLD = 6;

/** Spaces a path's points exactly `STEP` apart. */
function even(p: Path): Path {
  const at = new Float64Array(p.n); for (let i = 1; i < p.n; i++) at[i] = at[i - 1] + Math.hypot(p.x[i] - p.x[i - 1], p.z[i] - p.z[i - 1]);
  const n = Math.max(2, Math.floor(at[p.n - 1] / STEP) + 1), o: Path = { ...newLine(n), h: new Float64Array(n), k: new Float64Array(n), room: new Float64Array(n) };
  for (let i = 0, j = 1; i < n; i++) {
    const s = i * STEP; while (j < p.n - 1 && at[j] < s) j++;
    const f = clamp((s - at[j - 1]) / (at[j] - at[j - 1] || 1), 0, 1); for (const key of ['x', 'y', 'z', 'h', 'k'] as const) o[key][i] = p[key][j - 1] + (p[key][j] - p[key][j - 1]) * f; o.room[i] = Math.min(p.room[j - 1], p.room[j]);
  }
  return o;
}
