import { Surface, wrapAngle, type GroundHit, type SimMap } from '../../contracts';
import { CAB, TURNING_CIRCLE } from '../vehicle/spec';
import { inside } from './arches';
import { HALF, MID, NOSE, STEP, TAIL, kerbed, type Line, type Pose } from './path';
import { joinAt, poseOn, sweep } from './road';

/** Radius the middle of the back axle runs on in the Savoy turn. */
export const SAVOY_R = Math.sqrt((TURNING_CIRCLE.savoy / 2 - CAB.tyreWidth / 2) ** 2 - CAB.wheelbase ** 2) - CAB.track / 2;
/** One stretch of a manoeuvre: gear, curvature (right positive as seen from the driver's seat), metres, and whether it is a Savoy swing. */
export interface Arc { dir: 1 | -1; bend: number; length: number; savoy: boolean }
/** Something in the way: a box around (x, z). */
export interface Box { x: number; z: number; heading: number; length: number; width: number }

/** The surroundings are kept as a square grid of `N` cells a side: distance to the nearest thing up to `FAR` metres, and whether there is a kerb to climb. */
const CELL = 0.4, N = 100, FAR = 2.6;
/** The search remembers the best way to each half metre square, `NH` headings and gear, and gives up after `MAX` poses. */
const NB = 80, NH = 24, MAX = 5000;
/** What the cab can do next, and the seconds it costs, so that the plan found is the quickest one. */
const MOVES: readonly (Arc & { cost: number })[] = [
  ...[0, 0.12, -0.12, 0.215, -0.215].map((bend) => ({ dir: 1 as const, bend, length: 1, savoy: false, cost: 0.33 + Math.abs(bend) * 0.3 })),
  ...[1, -1].map((s) => ({ dir: 1 as const, bend: s / SAVOY_R, length: SAVOY_R * (Math.PI / 9), savoy: true, cost: Math.PI / 9 / 1.8 })),
  ...[0, 0.215, -0.215].map((bend) => ({ dir: -1 as const, bend, length: 1, savoy: false, cost: 0.7 + Math.abs(bend) * 0.3 })),
];
/** Seconds to change gear, to throw the wheels over for a Savoy turn, and for each metre driven with all four wheels up a kerb. */
const GEAR = 1.4, SWING = 0.7, KERB_COST = 1.6;
/** Circles that cover the cab: distances ahead of the back axle, and their radius. Five big ones do in the open. Close to things, two rows of small ones, which stick out only 0.2 m past its ends. */
const DISCS = [0, 1, 2, 3, 4].map((i) => -TAIL + ((NOSE + TAIL) * (i + 0.5)) / 5), DISC = Math.hypot((NOSE + TAIL) / 10, HALF);
const SMALL = [0, 1, 2, 3, 4, 5].map((i) => -TAIL + ((NOSE + TAIL) * (i + 0.5)) / 6), ROW = HALF / 2, DOT = Math.hypot((NOSE + TAIL) / 12, ROW);

/** Finds ways to turn round or get out of a corner by trying out what the cab can really do in the space around it. */
export class TurnPlanner {
  private readonly dist = new Float32Array(N * N); private readonly high = new Uint8Array(N * N); private readonly seen = new Float32Array(NB * NB * NH * 2); private x0 = 0; private z0 = 0; private scale = 1;
  // Poses tried: back axle position and heading, seconds so far, the pose before and the move that led here.
  private readonly nx = new Float64Array(MAX); private readonly nz = new Float64Array(MAX); private readonly nh = new Float64Array(MAX); private readonly ng = new Float64Array(MAX); private readonly up = new Int32Array(MAX); private readonly move = new Int8Array(MAX);
  private readonly heap = new Int32Array(MAX); private readonly key = new Float64Array(MAX); private size = 0; private readonly hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: Surface.None, edge: -1 }; private readonly curve: number[] = [];
  constructor(private readonly map: SimMap) {}

  private wall(ax: number, az: number, bx: number, bz: number): void {
    const { dist, x0, z0 } = this, cell = CELL * this.scale, dx = bx - ax, dz = bz - az, q = dx * dx + dz * dz || 1;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - FAR - x0) / cell)), i1 = Math.min(N - 1, Math.ceil((Math.max(ax, bx) + FAR - x0) / cell)), k0 = Math.max(0, Math.floor((Math.min(az, bz) - FAR - z0) / cell)), k1 = Math.min(N - 1, Math.ceil((Math.max(az, bz) + FAR - z0) / cell));
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) { const px = x0 + i * cell - ax, pz = z0 + k * cell - az, t = Math.max(0, Math.min(1, (px * dx + pz * dz) / q)), d = Math.hypot(px - dx * t, pz - dz * t); if (d < dist[k * N + i]) dist[k * N + i] = d; }
  }
  /** Takes in the 40 m around a point, or with a `scale` of 2 a rougher view of 80 m: solids, the edge of the world, kerbs and whatever is parked. */
  look(x: number, y: number, z: number, boxes: readonly Box[], scale = 1): void { // a building we are inside is one the street runs through
    const cell = CELL * scale, half = (N * cell) / 2; this.scale = scale; this.x0 = x - half; this.z0 = z - half; this.dist.fill(FAR);
    for (const s of this.map.solidsNear(x, z, half)) { if (s.maxY < y + 0.25 || s.minY > y + CAB.height || (s.kind === 'building' && inside(s.ring, x, z))) continue; const r = s.ring; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) this.wall(r[k], r[k + 1], r[i], r[i + 1]); }
    const f = this.map.playable; for (let i = 0, k = f.length - 1; i < f.length; k = i++) this.wall(f[k].x, f[k].z, f[i].x, f[i].z);
    for (const b of boxes) { const s = Math.sin(b.heading), c = Math.cos(b.heading), l = b.length / 2, w = b.width / 2, p = [[l, -w], [l, w], [-l, w], [-l, -w]].map(([a, d]) => [b.x + s * a + c * d, b.z - c * a + s * d]); for (let i = 0; i < 4; i++) this.wall(p[i][0], p[i][1], p[(i + 1) % 4][0], p[(i + 1) % 4][1]); }
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) this.high[k * N + i] = kerbed(this.map.ground(this.x0 + i * cell, this.z0 + k * cell, y, this.hit).surface) ? 1 : 0;
  }
  /** Least room around a cab with its back axle at (x, z), negative when it overlaps something. */
  room(x: number, z: number, h: number): number {
    const s = Math.sin(h), c = Math.cos(h); let least = FAR; for (const a of DISCS) least = Math.min(least, this.near(x + s * a, z - c * a)); if (least > DISC + 0.3 || least < 0) return least - DISC;
    least = FAR; for (const a of SMALL) for (let b = -ROW; b <= ROW; b += 2 * ROW) least = Math.min(least, this.near(x + s * a + c * b, z - c * a + s * b)); return least - DOT;
  }
  /** Distance from a point to the nearest thing, or -1 off the edge of what we have looked at. */
  private near(x: number, z: number): number {
    const { dist: d } = this, cell = CELL * this.scale, u = (x - this.x0) / cell, v = (z - this.z0) / cell, i = Math.floor(u), k = Math.floor(v); if (i < 0 || k < 0 || i >= N - 1 || k >= N - 1) return -1;
    const f = u - i, g = v - k, o = k * N + i; return (d[o] * (1 - f) + d[o + 1] * f) * (1 - g) + (d[o + N] * (1 - f) + d[o + N + 1] * f) * g;
  }
  /** Share of the wheels that are up a kerb. */
  private kerbs(x: number, z: number, h: number): number {
    const s = Math.sin(h), c = Math.cos(h), cell = CELL * this.scale; let n = 0;
    for (const a of [0, CAB.wheelbase]) for (const b of [-0.85, 0.85]) { const i = Math.round((x + s * a + c * b - this.x0) / cell), k = Math.round((z - c * a + s * b - this.z0) / cell); if (i >= 0 && k >= 0 && i < N && k < N) n += this.high[k * N + i]; } return n / 4;
  }
  /** Seconds to drive the curve that joins the line at `j` from a pose of the middle of the cab, or Infinity if its first few metres are blocked. Further on is ordinary driving, which can steer round things. */
  private join(line: Line, j: number, mid: Pose, tight: number): number {
    sweep(mid, poseOn(line, j), this.curve); const c = this.curve; let cost = 0;
    for (let i = 4; i + 1 < c.length; i += 4) { const h = Math.atan2(c[i] - c[i - 2], -(c[i + 1] - c[i - 1])), x = c[i] - Math.sin(h) * MID, z = c[i + 1] + Math.cos(h) * MID; if (this.room(x, z, h) < tight) { if (i < 36) return Infinity; cost += 0.6; } cost += 0.22 + this.kerbs(x, z, h) * KERB_COST; }
    return cost;
  }
  /** Metres to back up in a straight line until the road can be joined by steering alone, or 0 if `most` will not do it. The search below would find this too, but in the open it has too many other things to try. */
  backwards(cab: Pose, line: Line, from: number, to: number, bend: number, most: number, margin = 0.14): number {
    const { heading } = cab, s = Math.sin(heading), c = Math.cos(heading);
    for (let d = 1; d <= most; d++) {
      const x = cab.x - s * d, z = cab.z + c * d; if (this.room(x - s * MID, z + c * MID, heading) < margin) return 0; const mid: Pose = { x, z, heading }, j = joinAt(line, from, to, mid, bend, 5); if (j >= 0 && this.join(line, j, mid, 0.1) < Infinity) return d;
    }
    return 0;
  }
  /**
   * The quickest way from the cab's pose to where it can simply steer onto `line` between two indexes, or null if there is none. `bend` is the
   * sharpest curve allowed when joining and `margin` the room to keep. Without `savoy` it makes do with ordinary lock. Call `look` first.
   */
  plan(cab: Pose, line: Line, from: number, to: number, bend: number, margin = 0.14, savoy = true): Arc[] | null {
    const { nx, nz, nh, ng, up, move, seen, scale } = this, bin = 0.5 * scale, aim = poseOn(line, Math.min(to, from + Math.round(6 / STEP))), sa = Math.sin(aim.heading), ca = Math.cos(aim.heading), far = (to - from) * STEP; seen.fill(Infinity); this.size = 0;
    const x0 = cab.x - Math.sin(cab.heading) * MID, z0 = cab.z + Math.cos(cab.heading) * MID, start = Math.min(0, this.room(x0, z0, cab.heading) - margin); // already touching something: anything no worse will do
    const guess = (x: number, z: number, h: number): number => { const dx = x - aim.x, dz = z - aim.z; return Math.abs(wrapAngle(h - aim.heading)) * 0.75 + Math.max(0, Math.abs(dx * ca + dz * sa) - 1) * 0.3 + Math.max(0, dx * sa - dz * ca - far) * 0.4; };
    let n = 1; nx[0] = x0; nz[0] = z0; nh[0] = cab.heading; ng[0] = 0; up[0] = move[0] = -1; this.push(0, guess(x0, z0, cab.heading));
    while (this.size) {
      const a = this.pop(); if (a < 0) return this.trace(-a - 1);
      const was = move[a] >= 0 ? MOVES[move[a]] : null, x = nx[a], z = nz[a], h = nh[a];
      if (a && Math.abs(wrapAngle(h - aim.heading)) < 1.1) { const mid: Pose = { x: x + Math.sin(h) * MID, z: z - Math.cos(h) * MID, heading: h }, j = joinAt(line, from, to, mid, bend, 5); if (j >= 0) { const c = this.join(line, j, mid, Math.min(margin, 0.1) + start); if (c < Infinity) this.push(-a - 1, ng[a] + c + (was && was.dir < 0 ? GEAR : 0)); } }
      for (let q = 0; q < MOVES.length && n < MAX; q++) {
        const v = MOVES[q]; if (v.savoy && !savoy) continue; const length = v.savoy ? v.length : v.length * scale, turn = v.bend * length * v.dir, h1 = h + turn, chord = Math.abs(turn) < 1e-6 ? length : (2 * Math.sin(Math.abs(turn) / 2)) / Math.abs(v.bend), x1 = x + Math.sin(h + turn / 2) * chord * v.dir, z1 = z - Math.cos(h + turn / 2) * chord * v.dir;
        if (this.room(x1, z1, h1) < margin + start) continue;
        const change = was ? (was.dir !== v.dir ? GEAR : 0) + (v.savoy && !(was.savoy && was.bend === v.bend) ? SWING : was.savoy && !v.savoy ? 0.2 : 0) : (v.dir < 0 ? GEAR / 2 : 0) + (v.savoy ? SWING : 0), cost = ng[a] + v.cost * (length / v.length) + change + this.kerbs(x1, z1, h1) * KERB_COST * length;
        const bi = Math.floor((x1 - this.x0) / bin), bk = Math.floor((z1 - this.z0) / bin), bh = Math.floor(((wrapAngle(h1) + Math.PI) / (2 * Math.PI)) * NH) % NH, slot = ((bk * NB + bi) * NH + bh) * 2 + (v.dir < 0 ? 1 : 0); if (bi < 0 || bk < 0 || bi >= NB || bk >= NB || cost >= seen[slot]) continue;
        seen[slot] = cost; nx[n] = x1; nz[n] = z1; nh[n] = h1; ng[n] = cost; up[n] = a; move[n] = q; this.push(n, cost + guess(x1, z1, h1)); n++;
      }
    }
    return null;
  }
  private trace(i: number): Arc[] {
    const out: Arc[] = []; for (; i > 0; i = this.up[i]) { const { dir, bend, savoy, length } = MOVES[this.move[i]], d = savoy ? length : length * this.scale, next = out[0]; if (next && next.dir === dir && next.bend === bend) next.length += d; else out.unshift({ dir, bend, length: d, savoy }); }
    return out;
  }
  // A small binary heap of pose numbers. A way onto the line from pose i is stored as -i - 1.
  private push(id: number, k: number): void { const { heap, key } = this; if (this.size >= MAX) return; let i = this.size++; while (i > 0) { const p = (i - 1) >> 1; if (key[p] <= k) break; heap[i] = heap[p]; key[i] = key[p]; i = p; } heap[i] = id; key[i] = k; }
  private pop(): number { const { heap, key } = this, top = heap[0], id = heap[--this.size], k = key[this.size]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= this.size) break; if (c + 1 < this.size && key[c + 1] < key[c]) c++; if (key[c] >= k) break; heap[i] = heap[c]; key[i] = key[c]; i = c; } heap[i] = id; key[i] = k; return top; }
}
