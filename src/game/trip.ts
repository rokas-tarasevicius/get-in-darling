/** Where we are going and how it is going: the route, how much of it is left, and whether the driver is lost. */
import { along as pointOn, planLength, project } from '../map/line';
import { headingOf, wrapAngle, type EdgePos, type P2, type Place, type Profile, type Route, type SimMap, type SimWorld } from '../contracts';

export interface Leg { x: number; z: number; name: string; /** Place id, or ''. */ place: string; pos: EdgePos | P2; /** They get out here for a moment, rather than just driving by. */ stop: boolean; /** The way the cab should face there, with the kerb on its left. */ heading?: number }
export const legTo = (p: Place, stop: boolean): Leg => ({ x: p.stop.x, z: p.stop.z, name: p.name, place: p.id, pos: { edge: p.stop.edge, t: p.stop.t }, stop, heading: p.stop.heading });
export interface TripState { legs: Leg[]; at: number; driven: number; seconds: number; planned: number; plannedSeconds: number; wrongTurns: number }
export interface NextTurn { metres: number; turn: 'left' | 'right' | 'straight' | 'uturn'; onto: string }

const LOOK = 40, OFF = 26, SCAN = 14;
export class Trip {
  legs: Leg[]; at = 0; route: Route | null = null; /** Metres along `route`. */ along = 0; driven = 0; seconds = 0; planned = 0; plannedSeconds = 0; wrongTurns = 0;
  /** Smoothed progress along the route, m/s. */ private pace = 6.5; private i = 0; private off = 0; private since = 99; private last: P2; private rest: number[] = []; private restSeconds: number[] = []; /** The roads of the legs after this one. */ private later: (Route | null)[] = []; private best = Infinity; private worse = 0; private failed = 0;
  constructor(private readonly world: SimWorld, legs: Leg[], saved?: TripState) {
    this.legs = legs; this.last = { x: world.cab.x, z: world.cab.z };
    if (saved) Object.assign(this, { at: Math.min(saved.at, legs.length - 1), driven: saved.driven, seconds: saved.seconds, wrongTurns: saved.wrongTurns });
    this.plan(true);
    this.planned = saved?.planned ?? this.metresLeft(); this.plannedSeconds = saved?.plannedSeconds ?? this.legSeconds();
    if (this.route) this.pace = clamp(this.route.length / Math.max(1, this.route.seconds), 4, 12);
  }
  get leg(): Leg { return this.legs[this.at]; }
  get last_(): Leg { return this.legs[this.legs.length - 1]; }
  save(): TripState { return { legs: this.legs, at: this.at, driven: this.driven, seconds: this.seconds, planned: this.planned, plannedSeconds: this.plannedSeconds, wrongTurns: this.wrongTurns }; }

  /** Somewhere else from now on. */
  redirect(legs: Leg[]): void { this.legs = [...this.legs.slice(0, this.at), ...legs]; this.at = Math.min(this.at, this.legs.length - 1); this.plan(true); this.best = Infinity; this.worse = 0; this.planned = this.driven + this.metresLeft(); this.plannedSeconds = this.seconds + this.legSeconds(); }
  /** Got there by a road of our own: what was left to pass on the way no longer matters. */
  toEnd(): void { if (this.at < this.legs.length - 1) { this.at = this.legs.length - 1; this.plan(true); this.best = Infinity; this.worse = 0; } }
  /** This leg is done: on to the next. */
  advance(): void { if (this.at < this.legs.length - 1) { this.at++; this.plan(true); this.best = Infinity; this.worse = 0; } }

  /** Somebody in front of us who knows a way of their own: a bus goes where buses go. */ private guide: Float32Array | null = null;
  /** From now on the way is the one they take, as far as they go. Null: back to the road we would choose. */
  behind(line: Float32Array | null): void { if (line === this.guide || (line && (line.length < 6 || this.at < this.legs.length - 1))) return; this.guide = line; this.plan(false); this.best = Infinity; this.worse = 0; }
  /** From the cab onto their road, along it, and from where it ends to the door. */
  private alongWith(line: Float32Array): Route | null {
    // It may go right past the door: there we stop, and it goes on.
    const door = project(line, this.leg.x, this.leg.z), c0 = project(line, this.world.cab.x, this.world.cab.z); if (door.dist < 14 && door.t > c0.t) line = upTo(line, door.t);
    const { graph } = this.world.map, c = this.world.cab, on = project(line, c.x, c.z), all = planLength(line), from = on.dist < OFF ? on.t : Math.min(all, on.t + 25), at = pointOn(line, from), n = line.length;
    const first = on.dist < OFF ? null : graph.route({ x: c.x, y: c.y, z: c.z }, { x: at.x, y: at.y, z: at.z }, 'cab', { heading: c.heading }), last = graph.route({ x: line[n - 3], y: line[n - 2], z: line[n - 1] }, this.leg.pos, 'cab', { heading: headingOf(line[n - 3] - line[n - 6], line[n - 1] - line[n - 4]) });
    if ((on.dist >= OFF && !first) || !last) return null;
    const pts = [...(first?.pts ?? []), at.x, at.y, at.z]; for (let i = 3, run = 0; i < n; i += 3) { run += Math.hypot(line[i] - line[i - 3], line[i + 2] - line[i - 1]); if (run > from) pts.push(line[i], line[i + 1], line[i + 2]); } for (const v of last.pts) pts.push(v);
    const out = Float32Array.from(pts), length = planLength(out), before = length - last.length; return { profile: 'cab', steps: [...(first?.steps ?? []), ...last.steps], pts: out, length, seconds: (first?.seconds ?? 0) + (all - from) / 6 + last.seconds, streets: last.streets.map((x) => ({ ...x, from: x.from + before, to: x.to + before })), turns: last.turns.map((t) => ({ ...t, at: t.at + before })) };
  }

  private revision = 0;
  private plan(all: boolean): void {
    this.revision = this.world.streets?.revision ?? 0;
    const { graph } = this.world.map, c = this.world.cab;
    const { leg } = this, arrive = leg.stop && leg.heading !== undefined ? { arrive: leg.heading } : {};
    this.route = (this.guide && this.alongWith(this.guide)) ?? graph.route({ x: c.x, y: c.y, z: c.z }, this.leg.pos, 'cab', { heading: c.heading, ...arrive }) ?? graph.route({ x: c.x, y: c.y, z: c.z }, this.leg.pos, 'cab');
    this.failed = this.route ? 0 : this.failed + 1; this.i = 0; this.along = 0; this.off = 0; this.since = 0;
    if (all) { this.rest = []; this.restSeconds = []; this.later = []; for (let k = this.at; k < this.legs.length - 1; k++) { const r = graph.route(this.legs[k].pos, this.legs[k + 1].pos, 'cab', { flat: true }); this.later.push(r); this.rest.push(r?.length ?? crow(this.legs[k], this.legs[k + 1]) * 1.4); this.restSeconds.push(r?.seconds ?? crow(this.legs[k], this.legs[k + 1]) / 5); } }
  }
  /** Call about ten times a second. */
  update(dt: number): void {
    if (this.revision !== (this.world.streets?.revision ?? 0)) {
      this.plan(true); this.best = Infinity; this.worse = 0;
    }
    const c = this.world.cab, moved = Math.hypot(c.x - this.last.x, c.z - this.last.z);
    if (moved < 60) this.driven += moved; // further than that is a jump, not a drive
    this.last = { x: c.x, z: c.z }; this.seconds += dt; this.since += dt;
    const before = this.along, r = this.route;
    if (r) {
      const p = r.pts, n = p.length / 3; let best = Infinity, at = this.along, seg = this.i, run = this.alongOf(this.i);
      for (let k = this.i, ahead = 0; k < n - 1 && ahead < LOOK + moved * 3 + 60; k++) {
        const ax = p[k * 3], az = p[k * 3 + 2], dx = p[k * 3 + 3] - ax, dz = p[k * 3 + 5] - az, l = Math.hypot(dx, dz) || 1e-6, t = clamp(((c.x - ax) * dx + (c.z - az) * dz) / (l * l), 0, 1), d = Math.hypot(c.x - ax - dx * t, c.z - az - dz * t);
        if (d < best - 0.01) { best = d; at = run + l * t; seg = k; }
        run += l; ahead += l;
      }
      this.along = Math.max(at, this.along - SCAN); this.i = seg;
      this.off = best > OFF ? this.off + dt : 0;
      if (moved < 60) this.pace += (clamp((this.along - before) / Math.max(dt, 1e-3), 0, 25) - this.pace) * Math.min(1, dt / 35);
    }
    if ((this.off > 1.2 && this.since > 2) || (!r && this.since > 3 + this.failed * 3)) { if (r) this.wrongTurns++; this.plan(false); }
    const left = this.metresLeft();
    if (left < this.best - 1) { this.best = left; this.worse = 0; } else if (Math.abs(c.speed) > 1) this.worse += dt;
  }
  private lengths: Float32Array | null = null; private lengthsOf: Route | null = null;
  private alongOf(i: number): number {
    if (this.lengthsOf !== this.route) { const p = this.route!.pts, out = new Float32Array(p.length / 3); for (let k = 1; k < out.length; k++) out[k] = out[k - 1] + Math.hypot(p[k * 3] - p[k * 3 - 3], p[k * 3 + 2] - p[k * 3 - 1]); this.lengths = out; this.lengthsOf = this.route; }
    return this.lengths![i] ?? 0;
  }
  /** Metres by road to the end of this leg. */
  legMetres(): number { return this.route ? Math.max(0, this.route.length - this.along) : crow(this.world.cab, this.leg) * 1.4; }
  metresLeft(): number { return this.legMetres() + this.rest.reduce((a, b) => a + b, 0); }
  private legSeconds(): number { return (this.route?.seconds ?? crow(this.world.cab, this.leg) / 5) + this.restSeconds.reduce((a, b) => a + b, 0); }
  /** Seconds to the next stop at the pace the cab is making. Legs that are only driven by count towards the one after. */
  secondsToStop(): number { const m = this.nextStop().metres; return m / clamp(this.pace, 3.2, 16) + (m > 15 ? 1.5 : 0); }
  /** The next place where the cab has to stop, and how far it is by road. Before the end that is a stop on the way. */
  nextStop(): { leg: Leg; metres: number; last: boolean } { let k = this.at, m = this.legMetres(); for (let j = 0; k < this.legs.length - 1 && !this.legs[k].stop; k++, j++) m += this.rest[j] ?? 0; return { leg: this.legs[k], metres: m, last: k === this.legs.length - 1 }; }
  secondsLeft(): number { return this.metresLeft() / clamp(this.pace, 3.2, 16); }
  /** Seconds it takes from here if the cab gets going again, for warnings about the time. `secondsLeft` believes in the pace of the last half minute, and after a red light that is a crawl. */
  secondsNeeded(): number { return this.metresLeft() / clamp(Math.max(this.pace, (0.8 * this.planned) / Math.max(1, this.plannedSeconds)), 3.2, 16); }
  progress(): number { return clamp(1 - this.metresLeft() / Math.max(1, this.planned, this.driven * 0.6 + this.metresLeft()), 0, 1); }
  /** Going the wrong way for a while, and a good distance further off than we have been. */
  lost(): boolean { return this.worse > 18 && this.metresLeft() > this.best + 220; }
  /** Seconds until the road ahead, all the way to the end, comes within `within` metres of any of these points (x,z pairs); null if it does not. `key` names the points, so that each road is only searched once. */
  secondsTo(key: string, points: ArrayLike<number>, within: number): number | null {
    const pace = clamp(this.pace, 3.2, 16), now = this.route && spanOf(this.route, key, points, within);
    if (now && this.along <= now[1] + 4) return Math.max(0, now[0] - this.along) / pace;
    for (let k = 0, m = this.legMetres(); k < this.later.length; m += this.rest[k], k++) { const r = this.later[k], at = r && spanOf(r, key, points, within); if (at) return (m + at[0]) / pace; }
    return null;
  }
  nextTurn(): NextTurn | null {
    // A new road may begin behind the cab. Then its first turning is no use to anybody: turn round first. In front of the door it no longer matters.
    const r = this.route, { heading } = this.world.cab; if (r && r.length - this.along > 25) { const on = pointAt(r.pts, this.along + 3); if (on.dx * Math.sin(heading) - on.dz * Math.cos(heading) < -0.5) return { metres: 0, turn: 'uturn', onto: '' }; }
    const t = r?.turns.find((x) => x.at > this.along + 2 && x.turn !== 'straight'); return t ? { metres: t.at - this.along, turn: t.turn, onto: t.onto } : null;
  }
  get offRoute(): boolean { return this.off > 0.6; }
}
/** The first `t` metres of a line. */
function upTo(p: Float32Array, t: number): Float32Array { const end = pointOn(p, t), out: number[] = [p[0], p[1], p[2]]; for (let i = 3, run = 0; i < p.length; i += 3) { run += Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]); if (run >= t) break; out.push(p[i], p[i + 1], p[i + 2]); } out.push(end.x, end.y, end.z); return Float32Array.from(out); }
const spans = new WeakMap<Route, Map<string, [number, number] | null>>();
/** The first and last metre of a road that are within reach of any of these points. */
function spanOf(r: Route, key: string, points: ArrayLike<number>, within: number): [number, number] | null {
  let known = spans.get(r); if (!known) spans.set(r, (known = new Map())); const id = `${key} ${within}`, was = known.get(id); if (was !== undefined) return was;
  const p = r.pts; let span: [number, number] | null = null;
  for (let k = 3, run = 0; k < p.length; k += 3) {
    const ax = p[k - 3], az = p[k - 1], dx = p[k] - ax, dz = p[k + 2] - az, l = Math.hypot(dx, dz) || 1e-6;
    for (let q = 0; q < points.length; q += 2) { const t = clamp(((points[q] - ax) * dx + (points[q + 1] - az) * dz) / (l * l), 0, 1); if (Math.hypot(ax + dx * t - points[q], az + dz * t - points[q + 1]) >= within) continue; const at = run + l * t; if (!span) span = [at, at]; else { span[0] = Math.min(span[0], at); span[1] = Math.max(span[1], at); } }
    run += l;
  }
  known.set(id, span); return span;
}
export const crow = (a: P2, b: P2): number => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

export interface KerbFix { /** Metres between the near side of the cab and the kerb, negative when up on it. */ gap: number; edge: number; t: number; /** Pointing the way the traffic goes on this side. */ withTraffic: boolean }
const HALF = 0.94;
/** How well the cab is parked. Null when it is nowhere near a road. */
export function kerbSide(map: SimMap, c: { x: number; z: number; y: number; heading: number }): KerbFix | null {
  const near = map.graph.nearestEdge(c.x, c.z, { maxDist: 25, hintY: c.y }); if (!near) return null;
  const e = map.graph.edges[near.edge], [dx, dz] = directionAt(e.line ?? e.pts, near.t), along = Math.abs(wrapAngle(headingOf(dx, dz) - c.heading)) < Math.PI / 2;
  // `side` is the side of the road looking from a to b; ours is to the left of the way we are pointing.
  const left = (near.side === 'left') === along ? near.dist : -near.dist;
  return { gap: e.width / 2 - left - HALF, edge: near.edge, t: near.t, withTraffic: e.oneway ? along : left > -0.5 };
}
/** Something on wheels, or somebody on foot, right in front of the bonnet. */
export function inQueue(w: SimWorld): boolean {
  const c = w.cab, fx = Math.sin(c.heading), fz = -Math.cos(c.heading), blocks = (q: { x: number; z: number; y: number }, half: number, wide: number): boolean => { const dx = q.x - c.x, dz = q.z - c.z, ahead = dx * fx + dz * fz; return ahead > 0 && ahead - half < 9 && Math.abs(dx * fz - dz * fx) < wide && Math.abs(q.y - c.y) < 3; };
  return w.vehicles.some((v) => blocks(v, v.length / 2, 2.2)) || w.peds.some((p) => blocks(p, 0, 1.6));
}
/** Standing at the end of a street that has traffic lights: waiting, not parked. */
export function atLights(map: SimMap, c: { x: number; z: number; y: number; heading: number }): boolean {
  const near = map.graph.nearestEdge(c.x, c.z, { maxDist: 15, hintY: c.y }); if (!near) return false;
  const e = map.graph.edges[near.edge], [dx, dz] = directionAt(e.line ?? e.pts, near.t), along = Math.abs(wrapAngle(headingOf(dx, dz) - c.heading)) < Math.PI / 2;
  return map.graph.nodes[along ? e.b : e.a].signal >= 0 && (along ? e.length - near.t : near.t) < 34;
}
export function directionAt(p: Float32Array, t: number): [number, number] {
  for (let i = 3, run = 0; i < p.length; i += 3) { const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], l = Math.hypot(dx, dz); if (run + l >= t || i + 3 >= p.length) return [dx / (l || 1), dz / (l || 1)]; run += l; }
  return [0, -1];
}
export function pointAt(p: Float32Array, t: number): { x: number; y: number; z: number; dx: number; dz: number } {
  let left = Math.max(0, t);
  for (let i = 3; ; i += 3) { const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], l = Math.hypot(dx, dz) || 1e-9; if (left <= l || i + 3 >= p.length) { const f = Math.min(1, left / l); return { x: p[i - 3] + dx * f, y: p[i - 2] + (p[i + 1] - p[i - 2]) * f, z: p[i - 1] + dz * f, dx: dx / l, dz: dz / l }; } left -= l; }
}
export const routeSeconds = (map: SimMap, a: Leg['pos'], b: Leg['pos'], profile: Profile): Route | null => map.graph.route(a, b, profile);
/** Sides of the playable ground by strips of 64 m from north to south, each with those that come within `FAR` metres of it: at the start the game asks this about every kerb in town, and the outline has hundreds of sides. */
const FAR = 60, STRIP = 64, strips = new WeakMap<readonly P2[], Map<number, number[]>>(), NONE: readonly number[] = [];
function beside(p: readonly P2[], z: number): readonly number[] {
  let m = strips.get(p); if (!m) { strips.set(p, (m = new Map())); for (let i = 0; i < p.length; i++) { const a = p[i]!.z, b = p[i ? i - 1 : p.length - 1]!.z; for (let k = Math.floor((Math.min(a, b) - FAR) / STRIP); k <= Math.floor((Math.max(a, b) + FAR) / STRIP); k++) { const l = m.get(k); if (l) l.push(i); else m.set(k, [i]); } } }
  return m.get(Math.floor(z / STRIP)) ?? NONE;
}
/** Inside the drivable world by at least `margin` metres. Nobody should be waiting, or going, where the map runs out. */
export function inside(map: Pick<SimMap, 'playable'>, x: number, z: number, margin = 45): boolean {
  const p = map.playable; if (p.length < 3) return true; let odd = false;
  for (const i of margin <= FAR ? beside(p, z) : p.keys()) {
    const a = p[i], b = p[i ? i - 1 : p.length - 1]; if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) odd = !odd;
    const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < margin) return false;
  }
  return odd;
}
