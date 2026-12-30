import type { GroundHit, SystemHost } from '../../contracts';
import type { Rng } from '../rng';
import type { Area, FootDemand } from '../traffic/demand';
import { clamp } from '../traffic/geom';
import type { Grid } from '../traffic/grid';
import { FOOT, ROAD, type Feet } from './feet';
import type { Pave } from './pave';
import { Do, Job, type Person } from './person';
import type { Road } from './road';
import { spot, entry, type Exit, type Hop, type Over, type Way } from './way';

/** What the parts of the people system share. */
export interface Scene {
  readonly host: SystemHost; readonly rng: Rng; readonly feet: Feet; readonly pave: Pave; readonly road: Road;
  readonly people: Person[]; readonly grid: Grid; /** Scratch lists for people and vehicles nearby. */ readonly buf: Int32Array; readonly vbuf: Int32Array;
  demand: FootDemand; /** Share of passers-by who turn in at a door on any one stretch. */ indoors: number;
  /** Vehicles standing where people walk. */ readonly strays: readonly Stray[];
}
/** A vehicle standing on the pavement. */
export interface Stray { x: number; y: number; z: number; heading: number; hl: number; hw: number }

/** Everyone thinks once every this many ticks, in turn. */ export const THINK = 7;
/** Half the width of two people passing, with a little air. */ const PASS = 0.6, /** The same for somebody who stands still: people brush past those. */ CLOSE = 0.48;
/** How far out into the road people step to get past each other, metres from the kerb, and how much warning they want of anything coming, seconds. */ const GUTTER = 0.95, WARNING = 3;
const MAX = 24, sp = spot(), sq = spot(), STROLL = new Set<Area>(['soho', 'theatreland', 'shops', 'east']);

/** Does a line pass through a box? */
const cuts = (x0: number, z0: number, x1: number, z1: number, x: number, z: number, h: number, hl: number, hw: number): boolean => {
  const s = Math.sin(h), c = -Math.cos(h), ax = x0 - x, az = z0 - z, bx = x1 - x, bz = z1 - z, a0 = ax * s + az * c, a1 = bx * s + bz * c, b0 = az * s - ax * c, b1 = bz * s - bx * c; let lo = 0, hi = 1;
  for (const [p, q, m] of [[a0, a1, hl], [b0, b1, hw]]) { const d = q - p; if (Math.abs(d) < 1e-9) { if (Math.abs(p) > m) return false; continue; } const t0 = (-m - p) / d, t1 = (m - p) / d; lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1)); }
  return lo < hi;
};

/** Walking: along pavements, over crossings, round each other. */
export class Walk {
  /** Stretches across the way that are taken: from, to, seconds until it matters, and whether it is solid. */
  private readonly from = new Float64Array(MAX); private readonly to = new Float64Array(MAX); private readonly due = new Float64Array(MAX); private readonly hard = new Uint8Array(MAX); private m = 0;
  /** What `pick` decided: where across the way to go, and how much of their pace they can keep. */ private line = 0; private ease = 1;
  private readonly hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, edge: -1 };
  private readonly opts: (Exit | null)[] = []; private readonly odds: number[] = [];
  constructor(private readonly sc: Scene) {}

  // ---- Getting past people and things ----

  private block(a: number, b: number, t: number, hard: boolean): void { const m = this.m; if (m >= MAX) return; this.from[m] = a; this.to[m] = b; this.due[m] = t; this.hard[m] = hard ? 1 : 0; this.m++; }

  /** Notes the posts, bollards and trees in the next few metres of a strip. */
  private things(w: Way, dir: 1 | -1, s: number, pace: number): void { const l = w.things; for (let i = 0; i < l.length; i += 4) { const n = dir > 0 ? l[i] - s : s - l[i + 1], f = dir > 0 ? l[i + 1] - s : s - l[i]; if (f > 0 && n < 4) this.block(l[i + 2], l[i + 3], Math.max(0, n) / Math.max(0.5, pace), true); } }

  /** Notes who will be in the way. `fx, fz` is the way ahead, `ux, uz` across it, `v` where they are across it now. */
  private others(p: Person, fx: number, fz: number, ux: number, uz: number, v: number, pace: number): void {
    const { grid, people, buf } = this.sc, n = grid.near(p.x + fx * 1.4, p.z + fz * 1.4, 3.2, buf), lead = p.lead ?? p;
    for (let i = 0; i < n; i++) {
      const q = people[buf[i]]; if (q === p || (q.lead ?? q) === lead || Math.abs(q.y - p.y) > 2) continue;
      const ex = q.x - p.x, ez = q.z - p.z, f = ex * fx + ez * fz, l = ex * ux + ez * uz; if (f < -0.2 || l > 2.4 || l < -2.4) continue;
      const close = pace - q.vx * fx - q.vz * fz, gap = f - 0.45, t = gap <= 0 ? 0 : close > 0.12 ? gap / close : 9; if (t > 2.8) continue;
      const at = v + l + (q.vx * ux + q.vz * uz) * Math.min(t, 1.2); const wide = q.doing === Do.Stand ? CLOSE : PASS; this.block(at - wide, at + wide, t, false);
    }
  }

  /** A vehicle standing in the way: how much of the next few metres it covers, and how soon. */
  private box(p: Person, x: number, z: number, h: number, hl: number, hw: number, fx: number, fz: number, ux: number, uz: number, v: number, pace: number): void {
    const s = Math.sin(h), c = -Math.cos(h), ex = x - p.x, ez = z - p.z, f0 = ex * fx + ez * fz, l0 = ex * ux + ez * uz, lf = (s * fx + c * fz) * hl, ll = (s * ux + c * uz) * hl, wf = (s * fz - c * fx) * hw, wl = (s * uz - c * ux) * hw;
    let near = Infinity, lo = Infinity, hi = -Infinity, pf = f0 - lf + wf, pl = l0 - ll + wl;
    for (let k = 0; k < 4; k++) { // side by side, cut off level with the feet and 3.2 m on
      const a = k < 2 ? 1 : -1, b = k === 0 || k === 3 ? 1 : -1, qf = f0 + a * lf + b * wf, ql = l0 + a * ll + b * wl, d = qf - pf; let t0 = 0, t1 = 1;
      if (Math.abs(d) < 1e-9) { if (pf < 0 || pf > 3.2) t1 = -1; } else { const u = -pf / d, w = (3.2 - pf) / d; t0 = Math.max(0, Math.min(u, w)); t1 = Math.min(1, Math.max(u, w)); }
      if (t1 >= t0) { const la = pl + (ql - pl) * t0, lb = pl + (ql - pl) * t1; lo = Math.min(lo, la, lb); hi = Math.max(hi, la, lb); near = Math.min(near, pf + d * t0, pf + d * t1); } pf = qf; pl = ql;
    }
    if (hi >= lo && lo < 2.6 && hi > -2.6) this.block(v + lo - 0.36, v + hi + 0.36, Math.max(0, near - 0.4) / Math.max(0.5, pace), true);
  }
  private vehicles(p: Person, fx: number, fz: number, ux: number, uz: number, v: number, pace: number): void {
    const { road, vbuf, host: { cab } } = this.sc, n = road.near(p.x, p.z, 9, vbuf);
    for (let i = 0; i < n; i++) { const o = road.vehicles[vbuf[i]]; if (Math.abs(o.y - p.y) < 2.5 && o.id !== p.ride?.vehicle) this.box(p, o.x, o.z, o.heading, o.length / 2, o.width / 2, fx, fz, ux, uz, v, pace); }
    if (Math.abs(cab.x - p.x) < 8 && Math.abs(cab.z - p.z) < 8 && Math.abs(cab.y - p.y) < 2.5) this.box(p, cab.x, cab.z, cab.heading, 2.5, 0.98, fx, fz, ux, uz, v, pace);
  }

  /** Chooses where across the way to go: as near `wish` as possible without walking into anyone. */
  private pick(p: Person, v: number, wish: number, lo: number, hi: number): void {
    const { from, to, due, hard, m } = this, firm = p.fed < 3 ? 0 : 0.12; this.ease = 1; // somebody who has been turned back three times squeezes past the posts too
    this.line = clamp(wish, lo, hi); if (!m) { p.lean = 0; return; }
    let tight = Math.min(0.3, Math.max(0, p.stuck - 0.6) * 0.2), best = Infinity;
    for (; ; tight += 0.15) {
      for (let k = -2; k < m * 2; k++) {
        const j = k >> 1, slack = k >= 0 && hard[j] ? firm : tight, c = k === -2 ? clamp(wish, lo, hi) : k === -1 ? clamp(v, lo, hi) : k & 1 ? to[j] - slack + 0.01 : from[j] + slack - 0.01; if (c < lo || c > hi) continue;
        let cost = Math.abs(c - wish) * 0.5 + Math.abs(c - v); if (p.lean * (c - v) < -0.04) cost += 0.35; if (cost >= best) continue;
        for (let i = 0; i < m; i++) { const s = hard[i] ? firm : tight, a = from[i] + s, b = to[i] - s; if ((c > a && c < b) || (due[i] < 0.5 && ((v <= a && c >= b) || (v >= b && c <= a)))) { cost = Infinity; break; } }
        if (cost < best) { best = cost; this.line = c; }
      }
      if (best < Infinity || tight >= 0.3) break;
    }
    const side = this.line - v; p.lean = best < Infinity && Math.abs(side) > 0.05 ? Math.sign(side) : p.lean;
    for (let i = 0; i < m; i++) {
      const s = hard[i] ? firm : tight; if (v <= from[i] + s || v >= to[i] - s) continue; // not in my way
      this.ease = Math.min(this.ease, best < Infinity ? clamp((0.85 * due[i]) / Math.max(0.05, Math.abs(side)), 0.45, 1) : clamp((due[i] - 0.25) / 1.1, 0, 1));
    }
    if (best === Infinity) this.line = clamp(v, lo, hi);
  }

  /** Sets off towards a point at a pace. */
  private go(p: Person, x: number, z: number, pace: number): void { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1, k = (pace * this.ease) / d; p.wx = dx * k; p.wz = dz * k; if (pace * this.ease > 0.15) p.face = Math.atan2(dx, -dz); }

  /** One look along the strip they are on. Expects `s` and `v` to be up to date. */
  private stride(p: Person, w: Way, pace: number, wish: number, lo: number, hi: number): void {
    const { dir } = p, a = w.at(p.s, 0, sp), fx = a.fx * dir, fz = a.fz * dir, ux = a.ux, uz = a.uz; this.m = 0;
    let end = dir > 0 ? w.s1 : w.s0, hop = w.ends[dir > 0 ? 1 : 0]; const left = (end - p.s) * dir;
    this.things(w, dir, p.s, pace); if (left < 3 && hop) this.things(hop.way, hop.dir, entry(hop) - left * hop.dir, pace);
    this.others(p, fx, fz, ux, uz, p.v, pace); if (p.doing === Do.Cross) this.vehicles(p, fx, fz, ux, uz, p.v, pace);
    else for (const o of this.sc.strays) { // round it, by the road if need be
      if (Math.abs(o.x - p.x) > 9 || Math.abs(o.z - p.z) > 9 || Math.abs(o.y - p.y) > 2.5) continue; const k = this.m; this.box(p, o.x, o.z, o.heading, o.hl, o.hw, fx, fz, ux, uz, p.v, pace); if (this.m > k && this.from[k] < lo && this.to[k] > hi - 0.3) lo = Math.max(-2.4, this.from[k] - 0.3);
    }
    this.pick(p, p.v, wish, lo, hi);
    let s = p.s + dir * clamp(0.9 + 0.5 * pace, 1.1, 2.3) * (this.ease < 0.9 ? 0.7 : 1), y = w; const over = (s - end) * dir;
    if (over > 0) { if (hop) { const on = this.heading(p, hop); y = hop.way; s = entry(hop) + on * over; end = on > 0 ? y.s1 : y.s0; if ((s - end) * on > 0) s = end; } else s = end; }
    y.at(s, 0, sq); const v = lo < 0 || y.kind === 'over' ? this.line : Math.min(this.line, Math.max(0.05, sq.w)); this.go(p, sq.x + sq.ux * v, sq.z + sq.uz * v, pace);
  }

  /** One look on the way straight to a point. Returns the distance left. */
  private head(p: Person, x: number, z: number, pace: number): number {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < 0.05) { p.wx = p.wz = 0; return d; }
    const fx = dx / d, fz = dz / d; this.m = 0; if (d > 0.6) { this.others(p, fx, fz, -fz, fx, 0, pace); if (this.sc.strays.length || p.job !== Job.Pass) this.vehicles(p, fx, fz, -fz, fx, 0, pace); }
    for (let i = this.m - 1; i >= 0; i--) if (this.due[i] * pace > d - 0.5) { const k = --this.m; this.from[i] = this.from[k]; this.to[i] = this.to[k]; this.due[i] = this.due[k]; this.hard[i] = this.hard[k]; } // beyond where they are going
    this.pick(p, 0, 0, -1.4, 1.4); const on = Math.min(d, 1.5), off = this.line * Math.min(1, d / 1.5); let tx = p.x + fx * on - fz * off, tz = p.z + fz * on + fx * off;
    if (off && !this.sc.feet.clear(p.x, p.z, tx, tz, p.level)) { tx = x; tz = z; }
    this.go(p, tx, tz, Math.min(pace, 0.25 + d * 1.6)); return d;
  }

  // ---- Deciding where to go ----

  /** How well leaving a strip at one end suits someone with this goal, -1 to 1. */
  private lure(p: Person, w: Way, dir: 1 | -1): number {
    const hop = w.ends[dir > 0 ? 1 : 0]; if (!hop) return -1.2;
    const on = this.heading(p, hop), y = hop.way, a = y.at(hop.s ?? (hop.dir > 0 ? y.s1 : y.s0), 0, sq); let best = (a.fx * p.gx + a.fz * p.gz) * on;
    if (y.kind === 'corner') for (const e of y.exits) { const u = e.over.way, k = (u.uz[0] * p.gx - u.ux[0] * p.gz) * (e.end ? -1 : 1); if (k > best && e.over !== p.past) best = k; }
    return best;
  }

  /** Which way someone turns at the far end of a hop. */
  private heading(p: Person, h: Hop): 1 | -1 { if (h.s === undefined) return h.dir; const a = h.way.at(h.s, 0, sq); return a.fx * p.gx + a.fz * p.gz >= 0 ? 1 : -1; }
  /** Chooses how to leave this strip: over a crossing, in at a door, or off the end. */
  private plan(p: Person): void {
    const { rng, indoors } = this.sc, w = p.way!, { opts, odds } = this; p.planned = true; p.exit = null; p.door = -1; opts.length = odds.length = 0;
    const out = w.ends[p.dir > 0 ? 1 : 0], fed = p.fed > 0;
    if (w.kind === 'side' && w.doors.length && !p.lead && (rng() < indoors || (!out && rng() < 0.6))) { let near = Infinity; for (const s of w.doors) { const d = (s - p.s) * p.dir; if (d > 3 && d < near) { near = d; p.door = s; } } if (p.door >= 0) return; }
    opts.push(null); const on = this.lure(p, w, p.dir); odds.push(Math.exp(2.4 * on) * (fed ? 0.3 : 1)); let best = on;
    for (const e of w.exits) {
      if ((e.over === p.past && !fed) || (e.s - p.s) * p.dir < (w.kind === 'corner' ? -1.5 : fed ? -0.3 : 0.8) || (fed && this.barred(e))) continue; const { info, mouth } = e.over, road = e.over.way.edge, u = e.over.way, k = (u.uz[0] * p.gx - u.ux[0] * p.gz) * (e.end ? -1 : 1);
      const easy = info.kind !== 'informal' ? (mouth ? 1 : 0.5) : (mouth ? 0.85 : this.lively(road) ? 0.22 : p.drunk ? 0.12 : 0.05) * (road.lanesFwd + road.lanesBack > 2 || road.width > 11 ? 0.12 : 1); opts.push(e); odds.push(easy * Math.exp((fed ? 0.7 : 2.4) * k) * (fed ? 3 : 1)); if (k > best) best = k;
    }
    let r = 0; for (const o of odds) r += o; r *= rng(); let i = 0; while (i < odds.length - 1 && (r -= odds[i]) >= 0) i++; p.exit = opts[i];
    // Nothing goes where they were going, or they have changed their mind: a new goal, near enough the way they are walking.
    if (best < -0.1 || rng() < 0.05) this.aim(p, w, p.dir);
  }
  /** In a narrow street full of shops and bars people cross where they happen to be. */
  private lively(e: Over['way']['edge']): boolean { return e.width < 9 && e.lanesFwd + e.lanesBack < 3 && STROLL.has(this.sc.road.net.areaOf(e)); }
  /** Is something standing on the kerb where this crossing starts? */
  private barred(e: Exit): boolean {
    const y = e.over.way, a = y.at(e.end ? y.len : 0, y.typ / 2, sp); for (const o of this.sc.strays) { const s = Math.sin(o.heading), c = -Math.cos(o.heading), dx = a.x - o.x, dz = a.z - o.z; if (Math.abs(dx * s + dz * c) < o.hl + 0.7 && Math.abs(dz * s - dx * c) < o.hw + 0.7) return true; } return false;
  }
  /** This way is no good: back the way they came, with a mind to get out of here by whatever way there is. */
  private giveUp(p: Person): void { p.stuck = 0; p.fed = Math.min(9, p.fed + 1); this.part(p); p.planned = false; p.exit = null; p.door = -1; p.habit = this.sc.rng(); p.dir = -p.dir as 1 | -1; p.gx = -p.gx; p.gz = -p.gz; }

  /** Gives someone a goal roughly along the strip. */
  aim(p: Person, w: Way, dir: 1 | -1): void { const a = w.at(p.s, 0, sq), t = (this.sc.rng() - 0.5) * 1.5, c = Math.cos(t), s = Math.sin(t); p.gx = (a.fx * c - a.fz * s) * dir; p.gz = (a.fx * s + a.fz * c) * dir; }

  /** Speed they would like to go at now. */
  pace(p: Person): number { const d = this.sc.demand, w = this.sc.host.weather; return p.late || p.hustle > 0 || (w.rain > 0.22 && !p.up && p.dash < d.hurry * 0.7) ? 2.5 + p.dash * 1.2 : w.rain > 0.1 && !p.up ? p.pace * 1.15 : p.pace; }

  /** Could they walk in the gutter for a moment? Not with something standing there, nor with something on its way along it. */
  private gutterFree(p: Person, w: Way): boolean {
    if (w.kind !== 'side' || w.level || (p.exit && Math.abs(p.exit.s - p.s) < 3) || p.s < w.s0 + 1 || p.s > w.s1 - 1) return false; const { feet, road, vbuf, host: { cab } } = this.sc, a = w.at(p.s + 1.2 * p.dir, -0.6, sq), x = a.x, z = a.z; if (feet.under(x, z, w.level) !== ROAD || feet.at(x, z, w.level)) return false;
    const comes = (ox: number, oz: number, h: number, v: number, hl: number, hw: number): boolean => { const s = Math.sin(h), c = -Math.cos(h), dx = x - ox, dz = z - oz, on = dx * s + dz * c; return Math.abs(dz * s - dx * c) < hw + 0.8 && on > -hl - 0.6 && on < hl + 0.6 + Math.max(0, v) * WARNING; };
    if (comes(cab.x, cab.z, cab.heading, cab.speed, 2.5, 0.98)) return false; const n = road.near(x, z, 36, vbuf); for (let i = 0; i < n; i++) { const o = road.vehicles[vbuf[i]]; if (Math.abs(o.y - p.y) < 2.5 && comes(o.x, o.z, o.heading, o.speed, o.length / 2, o.width / 2)) return false; } return true;
  }

  /** Where the pavement is full, Londoners step off the kerb, walk round and step back on. Returns how far out they may go. */
  private stepOff(p: Person, w: Way, lo: number): number {
    const { time } = this.sc.host; if (p.crawl > 1.2 || p.gutter > time) { if (this.gutterFree(p, w)) { if (p.crawl > 1.2) p.gutter = time + 2.5; return Math.min(lo, -GUTTER); } p.gutter = 0; } return p.v < -0.2 && lo > p.v ? Math.max(-GUTTER, p.v) : lo;
  }

  // ---- One turn to think, by what they are doing ----

  think(p: Person): void {
    const { host, feet } = this.sc;
    host.map.ground(p.x, p.z, p.y, this.hit); p.ground = this.hit.y;
    if (p.nudge > 0) { p.nudge -= THINK / 60; p.wx = p.nx; p.wz = p.nz; p.face = Math.atan2(p.nx, -p.nz); return; }
    if (p.doing === Do.Walk) this.walk(p); else if (p.doing === Do.Cross) this.cross(p); else if (p.doing === Do.Kerb) this.kerb(p);
    else if (p.doing === Do.Go) { if (this.head(p, p.tx, p.tz, this.pace(p)) < 0.18 || p.stuck > 2.5) { p.wx = p.wz = 0; p.begin(p.then); p.face = p.th; p.stuck = 0; } }
    else if (p.doing === Do.Stand) { p.wx = p.wz = 0; }
    // Wanting to move and not moving.
    const want = Math.hypot(p.wx, p.wz) + (this.ease < 0.5 ? 0.5 : 0), move = p.doing === Do.Walk || p.doing === Do.Cross || p.doing === Do.Go; p.stuck = move && want > 0.3 && p.speed < 0.25 ? p.stuck + THINK / 60 : Math.max(0, p.stuck - THINK / 20);
    if (p.doing !== Do.Walk) p.mt = -1; else if (p.mt < 0 || host.time - p.mt > 10) { if (p.mt >= 0 && Math.hypot(p.x - p.mx, p.z - p.mz) < 3 && !p.lead) this.giveUp(p); p.mt = host.time; p.mx = p.x; p.mz = p.z; }
    p.crawl = p.doing === Do.Walk && want > 0.1 && p.speed < 0.45 * p.pace ? Math.min(3, p.crawl + THINK / 60) : Math.max(0, p.crawl - THINK / 120);
    if (want < 0.3 || p.doing !== Do.Walk || Math.abs(p.x - p.sx) > 0.5 || Math.abs(p.z - p.sz) > 0.5) { p.sx = p.x; p.sz = p.z; p.since = host.time; } else if (host.time - p.since > 2 && this.through(p)) return;
    if (p.stuck > 0.7) this.unstick(p); if (feet.at(p.x, p.z, p.level)) this.free(p);
  }

  /** Legs going, and no further on: the strip runs into the corner of a house there. Then straight on to the next bit of it that is free, corner or no corner. Never through a post or a tree. */
  private through(p: Person): boolean {
    const { feet, host } = this.sc, w = p.way; p.since = host.time; if (!w) return false;
    for (const d of [1, 1.6, 2.2, 2.8]) for (const in_ of [0, 0.5, 1, 1.6, 2.2]) {
      let s = p.s + p.dir * d, y = w; const end = p.dir > 0 ? w.s1 : w.s0, over = (s - end) * p.dir; if (over > 0) { const hop = w.ends[p.dir > 0 ? 1 : 0]; if (hop) { y = hop.way; s = clamp((hop.dir > 0 ? y.s0 : y.s1) + hop.dir * over, y.s0, y.s1); } else s = end; }
      y.at(s, 0, sq); const v = Math.min(p.v, Math.max(0.1, sq.w)) - in_; if (v < 0.1 && in_) break; const X = sq.x + sq.ux * v, Z = sq.z + sq.uz * v, dx = X - p.x, dz = Z - p.z, l = Math.hypot(dx, dz);
      if (l < 0.6 || l > 3.4 || feet.at(X, Z, p.level) || feet.under(X, Z, p.level) !== FOOT || feet.things(p.x, p.z, X, Z, p.level)) continue;
      p.nudge = p.through = l / 1.15; p.nx = (dx / l) * 1.15; p.nz = (dz / l) * 1.15; p.stuck = 0; return true;
    } return false;
  }

  /** Someone with a post in front of them takes a couple of steps round it. Someone who still gets nowhere turns back. */
  private unstick(p: Person): void {
    const { feet } = this.sc, l = Math.hypot(p.wx, p.wz);
    if (l > 0.3) { const fx = p.wx / l, fz = p.wz / l; if (!feet.clear(p.x, p.z, p.x + fx * 0.6, p.z + fz * 0.6, p.level)) { const first = p.id & 1 ? 1 : -1; for (const a of [0.8, -0.8, 1.4, -1.4, 2.1, -2.1]) { const t = a * first, c = Math.cos(t), s = Math.sin(t), x = fx * c - fz * s, z = fx * s + fz * c; if (feet.clear(p.x, p.z, p.x + x * 0.9, p.z + z * 0.9, p.level)) { p.nudge = 0.7; p.nx = x * 1.1; p.nz = z * 1.1; p.stuck = Math.max(0, p.stuck - 0.3); return; } } } }
    if (p.stuck >= (p.doing === Do.Cross ? 7 : 4)) this.giveUp(p);
  }

  /** Someone who has ended up in a cell with something solid in it heads for the nearest empty one. */
  private free(p: Person): void { const { feet } = this.sc; for (let r = 0.4; r < 3; r += 0.4) for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (!feet.at(x, z, p.level)) { this.ease = 1; this.go(p, x, z, 1); return; } } }

  /** Finds the nearest strip for someone who is not on one. */
  rejoin(p: Person): boolean {
    let best: Way | null = null, near = 9; for (const w of this.sc.pave.near(p.x, p.z, 9)) if (w.kind !== 'over' && w.level === p.level) { const a = w.locate(p.x, p.z, w.len / 2, sp), s = clamp(a.s, w.s0, w.s1), v = clamp(a.v, 0, a.w), b = w.at(s, v, sq), d = Math.hypot(b.x - p.x, b.z - p.z); if (d < near && this.sc.feet.clear(p.x, p.z, b.x, b.z, p.level)) { near = d; best = w; p.s = s; p.v = v; } }
    p.way = best; p.planned = false; p.exit = null; p.door = -1; if (!best) return false;
    const a = best.at(p.s, 0, sq); p.dir = a.fx * p.gx + a.fz * p.gz >= 0 ? 1 : -1; return true;
  }

  private walk(p: Person): void {
    if (p.lead) { if (this.follow(p, p.lead)) return; this.part(p); p.planned = false; } let w = p.way; if (!w) { if (!this.rejoin(p)) { p.wx = p.wz = 0; return; } w = p.way!; }
    w.locate(p.x, p.z, p.s, sp);
    if (((p.dir > 0 ? w.s1 : w.s0) - sp.s) * p.dir <= 0) {
      const hop = w.ends[p.dir > 0 ? 1 : 0]; p.planned = false; p.exit = null; p.door = -1;
      if (hop) { p.dir = this.heading(p, hop); p.way = w = hop.way; w.locate(p.x, p.z, entry(hop), sp); } else { p.dir = -p.dir as 1 | -1; p.gx = -p.gx; p.gz = -p.gz; p.past = null; }
    }
    if (w.forks.length && !p.exit && p.door < 0) for (const f of w.forks) if ((f.s - p.s) * p.dir >= 0 && (f.s - sp.s) * p.dir < 0 && this.sc.rng() < 0.3) { p.way = w = f.way; p.dir = f.dir; p.planned = false; p.s = f.at; this.aim(p, w, p.dir); w.locate(p.x, p.z, f.at, sp); break; }
    p.s = sp.s; p.v = sp.v; const pace = this.pace(p); if (!p.planned) this.plan(p);
    if (p.exit) { const d = (p.exit.s - p.s) * p.dir; if (d < 5 && this.toRoad(p, p.exit, pace, d)) return; }
    if (p.door >= 0) {
      const d = (p.door - p.s) * p.dir, a = w.at(p.door, 0, sq), deep = w.porch.get(p.door) ?? a.w, x = a.x + a.ux * deep, z = a.z + a.uz * deep;
      if (d < -1) p.door = -1; else if (d < 2.5) { const face = Math.atan2(a.ux, -a.uz); if (this.head(p, x, z, pace) < 0.4) { p.wx = p.wz = 0; p.begin(Do.Door); p.left = 0.9; p.face = face; p.show('enter', true); } return; }
    }
    const room = w.room(p.s, p.dir), wide = Math.min(room, 4.5); let wish = clamp(p.habit - 0.12 * p.dir * w.hand, 0.04, 0.96) * wide, lo = 0; // keep left, more or less
    if (p.drunk) { const t = this.sc.host.time + p.id * 7.3; wish += 0.9 * Math.sin(t * 0.8) + 0.6 * Math.sin(t * 0.31 + 1); if (p.dash < 0.3 && w.kind === 'side') { lo = -1.5; wish -= 1.2 * Math.max(0, Math.sin(t * 0.17)); } }
    lo = this.stepOff(p, w, lo);
    this.stride(p, w, p.drunk ? pace * (0.75 + 0.25 * Math.sin(this.sc.host.time * 0.6 + p.id)) : pace, wish, lo, room);
  }

  // ---- Over the road ----

  /** Heads for the kerb at a crossing, and steps out or stops there. Returns false while it is too early to turn off. */
  private toRoad(p: Person, e: Exit, pace: number, d: number): boolean {
    const { over: o, end } = e, a = o.way.locate(p.x, p.z, end ? o.way.len : 0, sp), v = clamp(a.v, 0.15, Math.max(0.15, a.w - 0.15)), b = o.way.at(end ? o.way.len : 0, v, sq), x = b.x, z = b.z, far = Math.hypot(x - p.x, z - p.z);
    if (d > 0.5 && !this.sc.feet.paved(p.x, p.z, x, z, p.level)) return false;
    if (d < -2.5 && far > 3) { p.exit = null; return false; }
    if (far < 0.9 + pace * 0.35) { if (!this.mayGo(p, o, end)) { this.waitAt(p, o, end); return true; } if (far < 0.5 || (a.v > 0.05 && a.v < a.w - 0.05)) { this.setOut(p, o, end); this.cross(p); return true; } }
    this.head(p, x, z, pace); return true;
  }

  /** Is now the time? */
  private mayGo(p: Person, o: Over, end: 0 | 1): boolean {
    const { road, vbuf } = this.sc, c = o.info, dir = end ? -1 : 1, pace = this.pace(p) * 1.1, waited = p.doing === Do.Kerb ? p.t : 0; p.half = -1;
    if (this.shut(o)) { if (waited < 5 + 7 * (1 - p.nerve) || (c.kind === 'signal' && road.man(c) !== 'walk')) return false; p.squeeze = true; } else p.squeeze = false; // a queue of cars: in the end they go between them
    if (c.kind === 'signal') {
      const man = road.man(c); if (man === 'walk') { for (const q of o.parts) if (road.rushed(q.info, vbuf)) return false; return true; }
      if (man === 'clear') return p.temper > 0.8 && o.way.len < 9 && this.clear(o, dir, 2, 0.6);
      // One goes, and suddenly it is safe for everybody.
      const led = this.sc.host.time - o.bold[end] < 1.8; return (p.drunk || p.nerve + (led ? 0.35 : 0) > 0.5) && (led || waited > 1.5) && !o.parts.some((q) => road.faced(q.info, vbuf)) && (this.clear(o, dir, pace, p.nerve * 0.8) || (waited > 3 && this.half(p, o, dir, pace, p.nerve * 0.8)));
    }
    const nerve = Math.min(0.97, (c.kind === 'zebra' ? 0.35 : 0.15) + p.nerve * 0.6 + waited * 0.015); return this.clear(o, dir, pace, nerve) || (c.kind !== 'zebra' && waited > 2 - 2 * p.nerve && this.half(p, o, dir, pace, nerve));
  }
  /** The near half is clear and the far half is not: then to the middle, and wait there. That is how London crosses. */
  private half(p: Person, o: Over, dir: 1 | -1, pace: number, nerve: number): boolean {
    if (p.drunk || p.lead || p.led || p.underTen || o.halfway > 2 || p.nerve < (o.info.island ? 0.1 : 0.28)) return false; const m = this.sc.road.middle(o); if (m < 0 || !this.clear(o, dir, pace, Math.min(0.97, nerve + 0.12), 1)) return false; p.half = m; return true;
  }
  /** All of the road, or with `half` only the near half (1), or the rest of it for someone in the middle (2). */
  private clear(o: Over, dir: 1 | -1, pace: number, nerve: number, half: 0 | 1 | 2 = 0): boolean {
    const { road } = this.sc, two = o.parts.length > 1, mid = half ? road.middle(o) : 0;
    for (const q of o.parts) {
      const d = (q.flip ? -dir : dir) as 1 | -1; if (two && half && ((q === o.parts[0]) === dir > 0) !== (half === 1)) continue; const m = (mid - q.s0) / Math.max(0.1, q.s1 - q.s0), at = dir > 0 ? m : 1 - m;
      if (!road.clear(q.info, d, pace, nerve, half < 2 ? 0 : two ? 0.001 : at, half === 1 && !two ? at : 1)) return false; // anything above 0 says they are on their way already
    }
    return true;
  }
  /** Is something standing right across the way over? */
  private shut(o: Over): boolean {
    const { road, vbuf, host: { cab } } = this.sc, w = o.way, m = w.w.length - 1, a = w.at(0, w.typ / 2, sp), x0 = a.x, z0 = a.z, b = w.at(m * w.step, w.typ / 2, sp), x1 = b.x, z1 = b.z; if (cuts(x0, z0, x1, z1, cab.x, cab.z, cab.heading, 2.8, 1.25)) return true;
    for (let i = 0, n = road.near((x0 + x1) / 2, (z0 + z1) / 2, w.len / 2 + 6, vbuf); i < n; i++) { const v = road.vehicles[vbuf[i]]; if (v.speed < 1 && cuts(x0, z0, x1, z1, v.x, v.z, v.heading, v.length / 2 + 0.3, v.width / 2 + 0.3)) return true; }
    return false;
  }

  /** Steps off the kerb. */
  setOut(p: Person, o: Over, end: 0 | 1): void {
    if (o.info.kind === 'signal' && this.sc.road.man(o.info) !== 'walk') o.bold[end] = this.sc.host.time;
    this.leaveSlot(p); p.over = o; if (p.half >= 0) { o.halfway++; p.paused = 0.001; } p.way = o.way; p.dir = end ? -1 : 1; o.way.locate(p.x, p.z, end ? o.way.len : 0, sp); p.s = sp.s; p.v = sp.v; p.exit = null; p.planned = true; p.begin(Do.Cross); p.walker.speed = this.pace(p); o.enlist(p.walker, p.s, p.dir, true);
  }
  private waitAt(p: Person, o: Over, end: 0 | 1): void {
    p.over = o; p.dir = end ? -1 : 1; this.takeSlot(p, o, end); p.begin(Do.Kerb); p.act = p.dash < 0.25 ? 'phone' : p.dash < 0.6 ? 'wait' : 'idle'; p.walker.speed = p.pace; o.enlist(p.walker, end ? o.way.len : 0, p.dir, false);
  }
  private takeSlot(p: Person, o: Over, end: 0 | 1): void {
    const l = o.spots[end], { grid, people, buf } = this.sc; let best = -1, near = Infinity;
    for (let i = 0; i < l.length / 2; i++) {
      if (o.taken[end] & (1 << i)) continue; const x = l[i * 2], z = l[i * 2 + 1], d = Math.hypot(x - p.x, z - p.z) + (i < 6 ? 0 : i < 14 ? 0.8 : 1.6); if (d >= near) continue;
      let busy = false; const n = grid.near(x, z, 0.5, buf); for (let k = 0; k < n; k++) if (people[buf[k]] !== p && people[buf[k]].speed < 0.1) busy = true; if (!busy) { near = d; best = i; }
    }
    p.slot = best; if (best >= 0) { o.taken[end] |= 1 << best; p.tx = l[best * 2]; p.tz = l[best * 2 + 1]; } else { p.tx = p.x; p.tz = p.z; }
  }
  private leaveSlot(p: Person): void { if (p.slot >= 0 && p.over) p.over.taken[p.dir > 0 ? 0 : 1] &= ~(1 << p.slot); p.slot = -1; }
  /** Takes someone off the books of the crossing they were using. */
  leaveRoad(p: Person): void { this.leaveSlot(p); p.half = -1; if (p.over) { if (p.paused) { p.over.halfway--; p.paused = 0; } p.over.dismiss(p.walker); p.over = null; } }

  private kerb(p: Person): void {
    const o = p.over!, end = p.dir > 0 ? 0 : 1, w = o.way, d = Math.hypot(p.tx - p.x, p.tz - p.z);
    if (d > 0.22 && p.t < 6) this.head(p, p.tx, p.tz, p.pace); else { p.wx = p.wz = 0; p.face = Math.atan2(w.uz[0] * p.dir, w.ux[0] * p.dir); }
    const L = p.lead; if (L && L.live && !L.scared) { if (L.doing === Do.Cross && L.over === o) this.setOut(p, o, end); else if (L.doing !== Do.Kerb) { this.leaveRoad(p); this.back(p, o, end); } return; }
    if (((p.t / (THINK / 60)) | 0) % 2 === 0 && this.mayGo(p, o, end)) { this.setOut(p, o, end); return; }
    if (p.t > (o.info.kind === 'signal' ? 75 : 14 + 30 * (1 - p.nerve))) { this.leaveRoad(p); this.back(p, o, end); p.past = o; } // not worth it
  }
  private back(p: Person, o: Over, end: 0 | 1): void { const l = o.land[end]; p.way = l.way; p.s = l.s; p.planned = false; p.exit = null; p.door = -1; p.dir = this.lure(p, l.way, 1) >= this.lure(p, l.way, -1) ? 1 : -1; p.begin(Do.Walk); }

  private cross(p: Person): void {
    const o = p.over; if (!o) { p.begin(Do.Walk); p.way = null; return; } const w = o.way; w.locate(p.x, p.z, p.s, sp); p.s = sp.s; p.v = sp.v; const left = ((p.dir > 0 ? w.len : 0) - p.s) * p.dir;
    if (left < 0.2) { this.land(p, o); return; }
    if (p.half >= 0 && (p.half - p.s) * p.dir < 0.4) { // on the white line, with traffic going past on both sides
      if (p.paused < 0.01) { o.dismiss(p.walker); p.act = p.dash < 0.18 ? 'phone' : 'wait'; } p.paused += THINK / 60;
      if (p.paused < 0.5 || !this.clear(o, p.dir, this.pace(p) * 1.15, Math.min(0.97, 0.25 + p.nerve * 0.6 + p.paused * 0.03), 2)) { p.wx = p.wz = 0; p.face = Math.atan2(w.uz[0] * p.dir, w.ux[0] * p.dir); if (p.paused > 6) { p.walker.speed = 0.5; o.enlist(p.walker, p.s, p.dir, true); } return; } // after a while somebody lets them go
      o.halfway--; p.paused = 0; p.half = -1;
    }
    let pace = Math.max(1.2, this.pace(p) * 1.08); if (p.drunk) pace = Math.max(0.9, pace * 0.8); else if (o.info.kind === 'signal' && left > 0.25 * w.len && this.sc.road.man(o.info) !== 'walk') pace = Math.max(pace, 1.9 + 0.5 * p.temper);
    // On to the line first, then a little freedom to either side of it, less near the kerbs.
    if (w.len - left < 0.6 && !p.squeeze && (p.v < -0.05 || p.v > sp.w + 0.05)) { w.at(p.dir > 0 ? 0.35 : w.len - 0.35, sp.w / 2, sq); this.head(p, sq.x, sq.z, pace); return; }
    if (p.stuck > 1.2) p.squeeze = true; const wide = p.squeeze && left > 1.5 ? 3.6 : Math.min(o.info.kind === 'informal' || p.squeeze ? 3 : 0.8, 0.5 * Math.max(0, Math.min(p.s, w.len - p.s) - 1.2)); p.walker.speed = pace; o.enlist(p.walker, p.s, p.dir, true); const wish = 0.15 + p.habit * Math.max(0, sp.w - 0.3), crowd = o.taken[p.dir > 0 ? 1 : 0] !== 0 && left < 4; this.stride(p, w, pace, crowd ? sp.w / 2 : wish, -wide, sp.w + wide);
  }

  /** Back on the pavement on the far side: left or right? */
  private land(p: Person, o: Over): void {
    const l = o.land[p.dir > 0 ? 1 : 0]; this.leaveRoad(p); p.past = o; p.way = l.way; l.way.locate(p.x, p.z, l.s, sp); p.s = clamp(sp.s, l.way.s0 + 0.01, l.way.s1 - 0.01); p.v = sp.v; p.planned = false; p.exit = null; p.door = -1;
    const a = Math.exp(2.4 * this.lure(p, l.way, 1)), b = Math.exp(2.4 * this.lure(p, l.way, -1)); p.dir = p.lead && p.lead.way === l.way ? p.lead.dir : this.sc.rng() * (a + b) < a ? 1 : -1; p.fed = 0; p.begin(Do.Walk); this.walk(p);
  }

  // ---- Together ----

  /** They go their separate ways. */
  part(p: Person): void { if (p.lead) { p.lead.led--; p.lead = null; } }

  /** Keeps someone at the side of whoever they are with. Returns false when they have lost each other. */
  private follow(p: Person, L: Person): boolean {
    const dx = L.x - p.x, dz = L.z - p.z; if (!L.live || dx * dx + dz * dz > 49 || L.job !== Job.Pass || L.crawl > 2.4) return false; // in a crush everybody looks after themselves
    if (L.scared) { p.wx = p.wz = 0; p.face = Math.atan2(dx, -dz); return true; }
    if (L.doing === Do.Kerb && L.over) { p.exit = null; this.waitAt(p, L.over, L.dir > 0 ? 0 : 1); return true; }
    if (L.doing === Do.Cross && L.over) { // straight after them, or if they were quicker, to the kerb and take a look
      const o = L.over, end = L.dir > 0 ? 0 : 1, s = o.way.locate(p.x, p.z, end ? o.way.len : 0, sp).s; if ((end ? o.way.len - s : s) > -1.1) { this.setOut(p, o, end); return true; }
      for (const e of o.land[end].way.exits) if (e.over === o && e.end === end) return this.toRoad(p, e, this.pace(p) * 1.2, 0); return false;
    }
    if (L.doing === Do.Door) { if (L.anim === 'enter' && Math.hypot(dx, dz) < 1.2) { p.wx = p.wz = 0; p.begin(Do.Door); p.left = 0.9; p.face = L.face; p.show('enter', true); } else { this.ease = 1; this.head(p, L.x, L.z, p.pace); } return true; }
    if (L.doing !== Do.Walk || !L.way) { p.wx = p.wz = 0; p.face = Math.atan2(dx, -dz); return true; }
    const w = L.way, a = w.locate(p.x, p.z, L.s, sp); p.way = w; p.dir = L.dir; p.s = a.s; p.v = a.v; p.planned = true; p.exit = null; p.door = -1; p.gx = L.gx; p.gz = L.gz;
    const room = w.room(p.s, p.dir); if (p.rank < 3 && (L.v + p.beside < 0 || L.v + p.beside > room) && L.v - p.beside >= 0 && L.v - p.beside <= room && L.led < 2) p.beside = -p.beside; // no room on this side of them
    const want = L.v + p.beside, line = clamp(want, 0, room), abreast = Math.abs(line - L.v) > 0.42, lag = (L.s - p.s) * p.dir - (abreast ? 0 : 0.8 * p.rank);
    this.stride(p, w, clamp(Math.max(L.speed, this.pace(L) * 0.6) + 0.9 * lag, 0.2, L.speed + 1.1), abreast ? line : clamp(L.v, 0, room), this.stepOff(p, w, 0), room); return true;
  }
}
