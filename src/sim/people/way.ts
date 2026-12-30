import type { RoadEdge } from '../../contracts';
import type { CrossingInfo, Walker } from '../traffic/net';
import type { Level } from './feet';

/** A place on a strip. `s` is metres along it, `v` metres from the kerb line towards the wall, `w` the room between the two. */
export interface Spot { x: number; z: number; s: number; v: number; w: number; /** Unit vector along the strip. */ fx: number; fz: number; /** Unit vector from kerb to wall. */ ux: number; uz: number }
export const spot = (): Spot => ({ x: 0, z: 0, s: 0, v: 0, w: 0, fx: 0, fz: -1, ux: 1, uz: 0 });

/** Going on to another strip: its start with `dir` 1, its end with -1. */
export interface Hop { way: Way; dir: 1 | -1; /** On to a strip that passes by, `s` metres along it: they turn whichever way suits them. */ s?: number }
/** Off a pavement into a street for walking that begins there: at `s`, on to `way` at its `at`. */
export interface Fork { s: number; way: Way; dir: 1 | -1; at: number }
/** Where a hop comes out. */ export const entry = (h: Hop): number => h.s ?? (h.dir > 0 ? h.way.s0 : h.way.s1);
/** Where a crossing leaves a strip. */
export interface Exit { s: number; over: Over; /** 0 at kerb `a` of the crossing, 1 at `b`. */ end: 0 | 1 }

/**
 * Somewhere to walk: a pavement, the turn round a corner, or a way over the road. It is cut across every metre or so, and each
 * cut runs from the kerb line to the wall line, so any `v` from 0 to the width is good ground.
 */
export class Way {
  /** The part in use. The ends are cut back where a corner takes over. */ s0 = 0; s1: number; readonly len: number;
  /** What is past the start and past the end, or null for a dead end. */ readonly ends: [Hop | null, Hop | null] = [null, null];
  /** Crossings along it, in order of `s`. */ readonly exits: Exit[] = []; /** Streets for walking that begin on it. */ readonly forks: Fork[] = [];
  /** Things to step round, four numbers each: from `s`, to `s`, from `v`, to `v`. */ readonly things: number[] = [];
  /** Doors in the building line, as `s`. */ readonly doors: number[] = [];
  /** Ways down to a station by `s`: they stand out in the pavement, `v` metres from the kerb, not in the building line. */ readonly porch = new Map<number, number>();
  /** How busy it is next to an ordinary busy pavement, and its first entry in the list of plots, for whoever fills the streets. */ busy = -1; plot = -1; /** Search it was last found by. */ mark = 0;
  /** Usual width. */ typ = 0; /** Metres from node a of the edge to the start. */ t0 = 0;

  /** `hand` is 1 when the wall is on the right of someone walking towards larger `s`. */
  constructor(
    readonly id: number, readonly kind: 'side' | 'corner' | 'over', readonly edge: RoadEdge, readonly level: Level, readonly hand: 1 | -1, readonly step: number,
    readonly ax: Float32Array, readonly az: Float32Array, readonly ux: Float32Array, readonly uz: Float32Array, readonly w: Float32Array,
  ) { this.len = this.s1 = step * (w.length - 1); this.typ = [...w].sort((p, q) => p - q)[w.length >> 1]; }

  /** World position of a place on the strip. `v` may go a little outside the strip. */
  at(s: number, v: number, out: Spot): Spot {
    const q = s / this.step, n = this.w.length - 2; let i = q > 0 ? q | 0 : 0; if (i > n) i = n; const j = i + 1, f = q - i < 0 ? 0 : q - i > 1 ? 1 : q - i, g = 1 - f;
    const ux = this.ux[i] * g + this.ux[j] * f, uz = this.uz[i] * g + this.uz[j] * f, l = 1 / Math.sqrt(ux * ux + uz * uz);
    out.x = this.ax[i] * g + this.ax[j] * f + ux * v; out.z = this.az[i] * g + this.az[j] * f + uz * v; out.s = s; out.v = v; out.w = this.w[i] * g + this.w[j] * f;
    out.ux = ux * l; out.uz = uz * l; out.fx = this.hand * out.uz; out.fz = -this.hand * out.ux; return out;
  }

  private ahead(i: number, x: number, z: number): number { return this.hand * ((x - this.ax[i]) * this.uz[i] - (z - this.az[i]) * this.ux[i]); }
  /** Finds a world position on the strip, starting from a guess of `s`. Before the start `s` is negative, past the end it is more than `len`. */
  locate(x: number, z: number, guess: number, out: Spot): Spot {
    const n = this.w.length - 2; let i = Math.floor(guess / this.step); if (!(i > 0)) i = 0; else if (i > n) i = n;
    let d0 = this.ahead(i, x, z), d1 = this.ahead(i + 1, x, z);
    for (;;) { if (d0 < 0 && i > 0) { i--; d1 = d0; d0 = this.ahead(i, x, z); } else if (d1 > 0 && i < n) { i++; d0 = d1; d1 = this.ahead(i + 1, x, z); } else break; }
    const f = d0 <= 0 ? 0 : d1 >= 0 ? 1 : d0 / (d0 - d1); this.at((i + f) * this.step, 0, out);
    out.v = (x - out.x) * out.ux + (z - out.z) * out.uz; out.x = x; out.z = z; if (d0 < 0) out.s = d0; else if (d1 > 0) out.s = this.len + d1; return out;
  }
  /** Room between kerb line and wall line, the least over the next few metres. */
  room(s: number, dir: 1 | -1): number { const n = this.w.length - 1, i = Math.max(0, Math.min(n, Math.round(s / this.step))); let w = this.w[i]; for (let k = 1; k < 4; k++) { const j = i + k * dir; if (j < 0 || j > n) break; if (this.w[j] < w) w = this.w[j]; } return w; }
  end(which: 0 | 1): number { return which ? this.s1 : this.s0; }
}

/** Where a crossing meets the pavement. */
export interface Landing { way: Way; s: number }
/** A crossing as drivers know it, and the stretch of the walk that is on it. `flip`: its own `a` end is the far one. */
export interface Part { info: CrossingInfo; s0: number; s1: number; flip: boolean }
/** A way over the road, with a strip to walk on and places to stand while waiting. Nearly always one crossing; two where a road in two halves has no island in the middle. */
export class Over {
  /** Places to wait at each end, as x,z pairs, best first. */ readonly spots: [number[], number[]] = [[], []];
  /** Which of them are taken, one bit each. */ readonly taken: [number, number] = [0, 0]; /** When somebody last stepped out from each end against the red man. */ readonly bold: [number, number] = [-99, -99]; /** How many are standing in the middle of the road. */ halfway = 0;
  readonly info: CrossingInfo;
  constructor(readonly parts: readonly Part[], readonly way: Way, readonly land: [Landing, Landing], /** Part of a junction rather than somewhere along the street. */ readonly mouth: boolean) { this.info = parts[0].info; }

  /** Tells drivers about someone at the kerb or, with `on`, in the road at `s`. */
  enlist(w: Walker, s: number, dir: 1 | -1, on: boolean): void {
    const p = this.parts, k = p[p.length > 1 && s > (p[0].s1 + p[1].s0) / 2 ? 1 : 0], u = Math.max(0, Math.min(1, (s - k.s0) / Math.max(0.1, k.s1 - k.s0)));
    w.u = k.flip ? 1 - u : u; w.dir = (k.flip ? -dir : dir) as 1 | -1; w.on = on; if (p.length > 1) for (const q of p) if (q !== k) strike(q.info.walkers, w); if (!k.info.walkers.includes(w)) k.info.walkers.push(w);
  }
  dismiss(w: Walker): void { for (const p of this.parts) strike(p.info.walkers, w); }
}
const strike = (l: Walker[], w: Walker): void => { const i = l.indexOf(w); if (i >= 0) { l[i] = l[l.length - 1]; l.pop(); } };
