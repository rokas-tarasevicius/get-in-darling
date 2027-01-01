import { wrapAngle, type CabState, type Lane, type LaneLink, type Ped, type SimEvents, type SystemHost } from '../../contracts';
import type { Rng } from '../rng';
import { CAB } from '../vehicle/spec';
import { Car, type Mover } from './car';
import { Corridor, Path, boxGap, clamp, lerp, pathPoint, pointBox } from './geom';
import type { Grid } from './grid';
import { EASE } from './kinds';
import { Lanes } from './lanes';
import { isRoad } from './raster';
import { Seg, type Meet, type Net } from './net';
import { styleOf, type Router } from './route';
import { Shunt } from './shunt';
import { AMBER, GREEN, RED, RED_AMBER, type Signals } from './signals';

/** Everything a driver can see or ask. */
export interface Scene {
  readonly host: SystemHost; readonly net: Net; readonly signals: Signals; readonly router: Router; readonly rng: Rng;
  readonly cars: Car[]; readonly grid: Grid; /** People standing or walking in the road, by index into `peds`. */ readonly roadPeds: Grid; peds: readonly Ped[]; tick: number;
  /** Route searches left this tick. */ searches: number;
  /** Seconds the player's cab has been standing still, and whether it has a reason to: a red light or a queue. */ readonly cabStill: number; readonly cabWaits: boolean; /** The player is standing across the road or turning round in it, as opposed to driving along it. */ readonly cabAcross: boolean; /** Not 0 when the player has been standing about where nobody parks, or with an indicator on: they want to get out, or across. Another number each time. */ readonly cabAsks: number;
  /** The player is turning in the road or has only just finished: the place everybody else keeps out of. */ readonly cabTurn: { readonly on: boolean; readonly x: number; readonly z: number };
  /** Give up on a planned stop at the kerb. */ dropHalt(c: Car): void; /** This cab, at the front of a rank, takes the first of the people waiting there. */ collect(c: Car): void;
  goalFor(c: Car): number; horn(c: Car, why: SimEvents['horn']['why'], seconds: number): void;
}

/** Half length and width of the player's cab. */
export const CAB_L = CAB.length / 2, CAB_W = CAB.width / 2;
/** Metres from the middle of a cab that is turning in the road which the others leave free: a tight turn, and a hand's breadth. */ export const TURN_ROOM = 7.5;
/** What folding the mirrors is worth on each side, metres. */ const SLIM = 0.12;
/** Moments ahead, in seconds, at which drivers imagine where the player will be. */
const AHEAD = [0, 0.35, 0.7, 1.1, 1.6, 2.2];

/** Seconds to cover `dist` metres, pulling away from speed `v` at `a` up to `top`. */
export const eta = (dist: number, v: number, a: number, top: number): number => {
  if (dist <= 0) return 0;
  if (v >= top) return dist / Math.max(v, 0.1);
  const t = (top - v) / a, d = ((v + top) / 2) * t;
  return d >= dist ? (Math.sqrt(v * v + 2 * a * dist) - v) / a : t + (dist - d) / top;
};

/** Is this one on the road ahead of the player, going the same way, no more than `far` metres on? Whatever it does, the player gets to wait for it. */
export const leads = (c: Car, cab: CabState, far: number): boolean => {
  const sx = Math.sin(cab.heading), sz = -Math.cos(cab.heading), dx = c.x - cab.x, dz = c.z - cab.z, on = dx * sx + dz * sz; return on > 3 && on < far && Math.abs(-dx * sz + dz * sx) < 8 && Math.abs(c.y - cab.y) < 3 && Math.cos(c.heading - cab.heading) > 0.6;
};

/** How many metres behind this one the player is. None at all if they are in front of it. */
export const trails = (c: Car, cab: CabState): number => { const dx = cab.x - c.x, dz = cab.z - c.z, d = Math.hypot(dx, dz); return dx * Math.sin(c.heading) - dz * Math.cos(c.heading) > 0.5 * d ? 0 : d; };

const pt = pathPoint(), dir = { x: 0, z: 0 };

export class Driver {
  /** The road in front of whoever is thinking. */ readonly cor = new Corridor(40);
  private readonly buf = new Int32Array(128); private readonly pbuf = new Int32Array(64);
  /** Where the player's cab will be: x, z, heading for each of `AHEAD`. */ private readonly cabAt = new Float64Array(AHEAD.length * 3);
  /** Times a vehicle had to be stopped dead by the last check rather than by its driver, for the soak report. */ saves = 0; savesFast = 0;
  private best = Infinity;

  readonly lanes: Lanes; readonly shunt: Shunt;
  constructor(private readonly sc: Scene) { this.lanes = new Lanes(sc, this); this.shunt = new Shunt(sc, sc.net.solid); sc.router.turnable = (k) => this.turnable(k); sc.router.hopeful = (k) => !this.awkward(k) && (this.swings.has(k.id) || (sc.net.radius(k) > 4.5 && (k.turn !== 'uturn' || k.length > 5))); sc.router.awkward = (k) => this.awkward(k); }

  private readonly swings = new Map<number, boolean>(); private readonly doubts: LaneLink[] = []; private readonly asked = new Set<number>();
  /** A turn that a car cannot get round without touching something. Until it has been tried, it gets the benefit of the doubt. */
  private awkward(k: LaneLink): boolean {
    const known = this.swings.get(k.id); if (known !== undefined) return !known;
    // Only what is close enough for somebody to drive soon is worth trying.
    const { cab } = this.sc.host; if (!this.asked.has(k.id) && Math.abs((k.line ?? k.pts)[0] - cab.x) < 420 && Math.abs((k.line ?? k.pts)[2] - cab.z) < 420) { this.asked.add(k.id); this.doubts.push(k); } return false;
  }
  /** Tries out one turn, with a car and with a lorry. Called now and then, so that nobody notices the work. */
  tryBend(): void { const k = this.doubts.pop(); if (k) { this.turnable(k); this.sc.net.fits(k); this.sc.net.look(k); } }

  /** Would a saloon get round this turn without touching a wall or losing its lane? Found out once by rolling one through it. */
  turnable(k: LaneLink): boolean {
    let ok = this.swings.get(k.id); if (ok !== undefined) return ok;
    const { net } = this.sc, from = net.lane(k.from), c = new Car(-1, 'car', 1, { hurry: 0.5, courtesy: 0.5, cheek: 0, pace: 1, headway: 1, space: 1, gap: 1 }); const to = net.lane(k.to), far = Math.min(2.5, to.len * 0.6), s0 = Math.max(0.1, from.len - 1.5), on = net.link(k.id), plan = (): void => { c.plan.push(on, to); }; c.place(from, s0, 0, 2.2); plan(); const lat = this.lanes.aim(c); c.place(from, s0, lat, 2.2); plan();
    ok = false; for (let i = (on.len + far + 9) / 0.11; i > 0; i--) { if (i % 3 < 1) c.aim = this.lanes.aim(c); c.propose(0.05); c.commit(0.05); if (this.shunt.inWall(c.x, c.y, c.z, c.heading, c.hl, c.hw) || Math.abs(c.lat) > 4) break; if (c.plan.length === 1 && c.s >= far && Math.abs(c.lat) < 1.2) { ok = true; break; } }
    this.swings.set(k.id, ok); return ok;
  }

  /** Once a tick: imagine where the player is going. */
  watchCab(): void {
    const c = this.sc.host.cab, back = c.speed < 0 ? -1 : 1, v = Math.hypot(c.vx, c.vz) * back, course = Math.abs(v) > 0.5 ? Math.atan2(c.vx * back, -c.vz * back) : c.heading;
    for (let k = 0; k < AHEAD.length; k++) {
      const t = AHEAD[k], turn = clamp(c.yawRate, -1.5, 1.5) * t, mid = course + turn / 2;
      this.cabAt[k * 3] = c.x + Math.sin(mid) * v * t; this.cabAt[k * 3 + 1] = c.z - Math.cos(mid) * v * t; this.cabAt[k * 3 + 2] = c.heading + turn;
    }
  }

  // ---- The way ahead ----

  /** Does this lane have a link to that directed edge? */
  reaches(c: Car, lane: Lane, next: number): boolean { for (const k of lane.links) if ((c.priv ? k.cab : k.car) && this.sc.net.dirId(this.sc.net.graph.lanes[k.to]) === next) return true; return false; }

  /** Keeps enough lanes and links in the plan to see where it is going. */
  extend(c: Car): void {
    const { net } = this.sc, { lanes } = net.graph, plan = c.plan; let d = -c.s; for (const p of plan) d += p.len;
    for (let guard = 0; d < 85 && guard < 24; guard++) {
      const last = plan[plan.length - 1];
      if (last.link) { const l = net.lane(last.link.to); plan.push(l); d += l.len; continue; }
      if (!last.lane) return; // a line drawn by the game
      if (c.route[c.leg] !== last.id) { const i = c.route.indexOf(last.id); if (i >= 0) c.leg = i; else { c.route = [last.id]; c.leg = 0; } }
      if (c.leg + 1 >= c.route.length && !this.renew(c, last.lane)) return;
      const next = lanes[c.route[c.leg + 1]];
      if (next.edge === last.edge && next.dir === last.dir) { // change lane first, straight to the one that goes on
        let to = next; for (let j = c.leg + 2; j < c.route.length && (!to.links.length || to.length < 6) && lanes[c.route[j]].edge === last.edge && lanes[c.route[j]].dir === last.dir; j++) to = lanes[c.route[j]]; // past a stub
        if (plan.length === 1) this.wish(c, net.lane(to.id), 'turn');
        else if (plan.length === 2 && plan[0].link && last.len < c.nose + 2.5 && c.wait > 1.5) { plan[1] = net.lane(to.id); c.leg = c.route.indexOf(to.id); continue; } // no room to do that on a stub: swing straight into the one beside it
        return;
      }
      const k = last.lane.links.find((q) => q.to === next.id && (c.priv ? q.cab : q.car)); if (!k) { c.route.length = c.leg + 1; if (guard > 20) return; continue; }
      const s = net.link(k.id); plan.push(s); d += s.len; c.leg++;
    }
  }

  /** A new way on from this lane. False at the end of the road, or when there is no time to think about it this tick. */
  private renew(c: Car, l: Lane): boolean {
    const { router, rng, net } = this.sc, d = net.dirId(l);
    if (c.way) { const at = c.way.indexOf(d), r = at >= 0 ? router.along(l.id, c.way, at, c.priv) : null; if (r && r.length > 1) { c.route = r; c.leg = 0; return true; } if (c.script) return false; if (at < 0 || at >= c.way.length - 1 || !r) { c.way = null; c.busRoute = -1; } }
    if (c.script) return false;
    if (this.sc.searches > 0) {
      this.sc.searches--; const goal = this.sc.goalFor(c), r = goal >= 0 ? router.find(l.id, goal, styleOf(c), c.priv) : null;

      if (r && r.length > 1) { c.route = r; c.leg = 0; c.goal = goal; return true; }
    } else if (c.plan.length > 2) return false; // it can wait a tick
    const k = router.wander(l, c, rng); if (k) { c.route = [l.id, k.to]; c.leg = 0; return true; }
    let side = -1, off = 9; for (const q of net.lanesOf(d)) if (q.id !== l.id && q.links.some((k) => (c.priv ? k.cab : k.car)) && (c.priv || q.kind !== 'bus') && Math.abs(q.index - l.index) < off) { off = Math.abs(q.index - l.index); side = q.id; } if (side < 0) return false; // this lane just ends
    c.route = [l.id, side]; c.leg = 0; return true;
  }
  private wish(c: Car, to: Seg, why: string): void { if (c.want !== to) { c.want = to; c.wantFor = 0; } c.wantWhy = why; }

  /** Forget the route and take whatever this lane offers. */
  replan(c: Car, not = -1): boolean {
    const { net, rng, router } = this.sc, seg = c.plan[0]; if (!seg.lane || c.script) return false;
    const k = router.wander(seg.lane, c, rng, not); if (!k) return false;
    c.plan.length = 1; c.plan.push(net.link(k.id), net.lane(k.to)); c.route = [seg.id, k.to]; c.leg = 1; c.want = null; c.pass = null;
    return true;
  }

  /** Takes the next turning on the left instead of carrying on: waiting to turn right would only hold everybody up. False if there is none worth taking, or no time to get ready for it. */
  turnOff(c: Car): boolean {
    const { net, router } = this.sc, { lanes, edges } = net.graph, seg = c.plan[0], l = seg.lane; if (!l || c.script || c.way || c.halt || c.siren || c.pass || c.want || c.back > 0 || seg.len - c.s < 14 + c.speed * 2) return false;
    for (const id of [l.id, l.left, l.right]) if (id >= 0 && (c.priv || lanes[id].kind !== 'bus')) for (const k of lanes[id].links) {
      if ((k.turn !== 'left' && !(k.turn === 'right' && id === l.right)) || !router.open(k, styleOf(c), c.priv && !c.big)) continue; const to = lanes[k.to], e = edges[to.edge]; if (e.cls === 'service' || e.cls === 'living_street' || net.deadEnd(net.dirId(to), c.priv) || this.swings.get(k.id) === false || (!c.two && net.pinched.has(k.to))) continue;
      c.route = id === l.id ? [l.id, k.to] : [l.id, id, k.to]; c.leg = 0; c.goal = -1; c.plan.length = 1; this.extend(c); return true;
    }
    return false;
  }

  // ---- Looking ----

  /** Lays out the strip of road the front axle is about to pass over. */
  private look(c: Car, horizon: number): void {
    const cor = this.cor; cor.clear(); cor.add(c.fx, c.y, c.fz);
    const fade = c.soft + 0.4; let i = 0, base = -c.s, seg = c.plan[0], hint = c.hint;
    for (let d = 1.4, step = 1.4; ; d += step, step = Math.min(3.2, step + 0.12)) {
      if (d > horizon) d = horizon;
      while (d > base + seg.len && i < c.plan.length - 1) { base += seg.len; seg = c.plan[++i]; hint = 0; }
      if (d > base + seg.len + 0.5 && i === c.plan.length - 1) { seg.path.at(seg.len, pt, seg.path.n); const lat = c.aim; cor.add(pt.x + Math.cos(pt.h) * lat, pt.y, pt.z + Math.sin(pt.h) * lat); break; }
      seg.path.at(d - base, pt, hint); hint = pt.i;
      const lat = c.aim + (c.lat - c.aim) * Math.exp(-d / fade);
      if (!cor.add(pt.x + Math.cos(pt.h) * lat, pt.y, pt.z + Math.sin(pt.h) * lat) || d >= horizon) break;
    }
  }

  /** How hard the driver would brake for something `gap` metres ahead doing `v` metres a second. */
  idm(c: Car, gap: number, v: number): number {
    const a = c.body.acc, t = c.temper, s = t.space + Math.max(0, c.speed * t.headway + (c.speed * (c.speed - v)) / (2 * Math.sqrt(a * c.body.dec))), g = Math.max(gap, 0.1);
    return a * (1 - (s / g) * (s / g));
  }
  /** Takes the most pressing thing in front as the one to follow. */
  private follow(c: Car, o: Mover | null, gap: number, v: number, cos: number): void {
    if (o && o === c.passing) gap += Math.max(0, c.temper.space - 0.4); // creeping round it: a hand's breadth will do
    const a = this.idm(c, gap, v); if (a >= this.best) return;
    this.best = a; c.lead = o; c.leadGap = gap; c.leadV = v; c.leadCos = cos;
  }
  /** Never faster than `v` once `dist` metres on. */
  private slowTo(c: Car, v: number, dist: number, why: string): void {
    const now = Math.sqrt(v * v + 3 * Math.max(0, dist)), old = Math.sqrt(c.cap * c.cap + 3 * Math.max(0, c.capAt));
    if (now < old) { c.cap = v; c.capAt = Math.max(0, dist); if (now < c.speed + 0.5) c.why = why; }
  }
  private stopIn(c: Car, dist: number, why: string): void { if (dist < c.stopGap) { c.stopGap = dist; c.why = why; } }

  think(c: Car): void {
    if (c.about) return; const { host } = this.sc, v = c.speed;
    this.extend(c);
    this.best = Infinity; c.lead = null; c.leadGap = Infinity; c.leadV = 0; c.leadCos = 1; c.stopGap = Infinity; c.why = 'go'; c.gives = 0; const cap = c.cap, capAt = c.capAt; c.cap = 99; c.capAt = 0;
    if (c.pass && !c.plan.includes(c.pass)) c.pass = null;
    c.cruise = this.pace(c);
    c.aim = this.elbows(c, this.lanes.aim(c));
    if (host.streetRules) {
      c.aim = host.streetRules.guide(c, c.lat, c.aim,
        (speed, d) => this.slowTo(c, speed, d, 'works'), d => this.stopIn(c, d, 'halt'));
    }
    const horizon = clamp((v * v) / 3.2 + 2.2 * v + 14 + c.length * 0.8, 20, 78);
    this.look(c, horizon);
    this.vehicles(c, horizon); this.people(c, horizon);
    const dx = host.cab.x - c.x, dz = host.cab.z - c.z; if (dx * dx + dz * dz < 4900) this.player(c);
    this.junctions(c, horizon);
    if (c.cap < 99) c.capFor = 0.5; else if ((c.capFor -= 0.1) > 0) { c.cap = cap; c.capAt = capAt; }
    if (c.end) { const seg = c.plan.find((p) => p.lane && c.way![c.way!.length - 1] === this.sc.net.dirId(p.lane)); if (seg) { const s = Math.max(seg.path.project(c.end.x, c.end.z, seg.len / 2, seg.len, seg.len), c.script!.lead === undefined ? 0 : Math.min(c.length + 2, seg.len - 1)), to = this.distTo(c, seg, s); this.stopIn(c, Math.max(0, to), 'arrived'); if (to < 0.8) c.script!.done = true;
      // Somebody who is being followed pulls in there, like anybody who has arrived, and leaves the road to the rest.
      if (c.script!.lead !== undefined && !c.halt && to > 1 && to < 32 && seg.lane!.left < 0) c.halt = { seg, s, stay: Infinity, kind: 'delivery', ref: 0, stopped: false }; } }
    if (c.script?.done) this.stopIn(c, 0, 'arrived');
    if (c.ponder > 0) this.stopIn(c, Math.max(0, (v * v) / 3), 'thinking'); if (c.room > 0 && c.back <= 0 && c.lead === host.cab) this.stopIn(c, 0, 'after you'); // unless there is room to slip by on the left

    this.lanes.consider(c);
  }

  /** Keeps the sides clear: a line that would lean on whatever is alongside is bent until it does not. */
  private elbows(c: Car, aim: number): number {
    const { cars, grid, host } = this.sc, sx = Math.sin(c.heading), sz = -Math.cos(c.heading); let lo = -Infinity, hi = Infinity;
    const beside = (x: number, z: number, h: number, hl: number, hw: number): void => {
      const dx = x - c.x, dz = z - c.z, on = dx * sx + dz * sz, off = -dx * sz + dz * sx, cos = Math.abs(Math.cos(h - c.heading)), sin = Math.abs(Math.sin(h - c.heading));
      if (Math.abs(on) > c.hl + hl * cos + hw * sin + 0.4 || on > c.hl + hl * cos + hw * sin) return;
      let room = Math.abs(off) - (hw * cos + hl * sin) - c.hw - 0.14; if (room > 3 || room < -0.6) return; if (room < -0.1) room -= 0.4; // touching: steer away and mean it
      if (off > 0) hi = Math.min(hi, c.lat + room); else lo = Math.max(lo, c.lat - room);
    };
    const n = grid.near(c.x, c.z, c.hl + 7, this.buf);
    for (let i = 0; i < n; i++) { const o = cars[this.buf[i]]; if (o !== c && !c.truce.has(o.id) && Math.abs(o.y - c.y) < 2.8) beside(o.x, o.z, o.heading, o.hl, o.hw); }
    const cab = host.cab; if (Math.abs(cab.x - c.x) < 12 && Math.abs(cab.z - c.z) < 12 && Math.abs(cab.y - c.y) < 2.8) beside(cab.x, cab.z, cab.heading, CAB_L, CAB_W);
    return lo > hi ? (lo + hi) / 2 : aim < lo ? lo : aim > hi ? hi : aim;
  }

  /** The speed this driver would like, bends and weather allowed for. */
  private pace(c: Car): number {
    const w = this.sc.host.weather, bold = (c.big ? 0.82 : c.two ? 0.95 : 0.93 + 0.17 * c.temper.hurry) * (1 - 0.1 * w.wet - 0.3 * w.snowCover);
    const own = c.kind === 'cycle' ? 4.4 + 2.6 * c.temper.hurry : c.kind === 'ebike' ? 6.2 + 1.6 * c.temper.hurry : c.kind === 'bin-lorry' ? 7 : 99;
    const keen = c.chased > 0 && !c.two ? 1.3 : 1; let d = -c.s, v = Math.min(own, c.plan[0].limit * c.temper.pace) * keen; v = Math.min(v, c.plan[0].limit * c.temper.pace * keen * (1 - 0.06 * w.wet - 0.35 * w.snowCover - 0.25 * w.fog));
    v = Math.min(v, c.plan[0].capAt(c.s) * bold);
    for (let j = 0; j < c.plan.length - 1 && d < 40; j++) { d += c.plan[j].len; const n = c.plan[j + 1], top = Math.min(n.cap[0] * bold, n.limit * c.temper.pace * keen); v = Math.min(v, Math.sqrt(top * top + 3.2 * Math.max(0, d))); }
    if (c.script) v = Math.min(v, c.script.pace * this.mirror(c)); if (c.slowFor > 0) v = Math.min(v, c.slow); if (c.astray > 0) v = Math.min(v, 2.6);
    // Off the line, or pointing across it: no faster than it takes to get back.
    const off = Math.abs(c.lat - c.aim); if (off > 1.3 && !c.passing && !c.siren) v = Math.min(v, Math.max(2.4, 6.5 - off)); { const p = c.plan[0].path, twist = Math.abs(wrapAngle(c.heading - Math.atan2(p.dx[c.hint], -p.dz[c.hint]))); if (twist > 0.8) v = Math.min(v, 2.4); }
    if (c.kind === 'cab' && !c.occupied && !c.halt) v *= 0.86; if (c.urged > 0 && !c.two) v *= 1.14;
    return v;
  }

  /** How much of its pace somebody who is being followed keeps up, with the player this far behind: all of it when they are close, or in front. */
  private mirror(c: Car): number {
    if (c.script!.lead === undefined || c.script!.done) return 1; const behind = trails(c, this.sc.host.cab); return behind < EASE ? 1 : lerp(1, this.heldUp(c) ? 0.8 : 0.3, clamp((behind - EASE) / 40, 0, 1));
  }

  /** Is somebody else waiting behind this one? Then the player is probably behind them, and standing still only keeps everybody there. */
  heldUp(c: Car): boolean { return this.sc.cars.some((o) => o.lead === c && o.leadGap < 9 && o.speed < 3 && !o.halt); }

  private vehicles(c: Car, horizon: number): void {
    const { cars, grid } = this.sc, cor = this.cor, v = c.speed, r = horizon / 2 + 7;
    const n = grid.near(c.fx + Math.sin(c.heading) * (r - 7), c.fz - Math.cos(c.heading) * (r - 7), r, this.buf);
    const tight = c.hw + (c.slim > 0 ? -SLIM : 0.05), roomy = c.slim > 0 ? tight : c.hw + (c.two ? 0.16 : 0.24) + 0.018 * v;
    for (let i = 0; i < n; i++) {
      const o = cars[this.buf[i]]; if (o === c || c.truce.has(o.id)) continue;
      if (o.want && o.want === c.plan[0] && o.wantFor > 0.8 && (c.temper.courtesy > (o.kind === 'bus' ? 0.2 : 0.42) || !o.plan[0].lane?.links.length)) { // let them in
        const on = (o.x - c.fx) * Math.sin(c.heading) - (o.z - c.fz) * Math.cos(c.heading) - o.hl - c.nose, ends = o.plan[0].len - o.s - o.nose < 8;
        if (ends && on > -o.length * 0.6 && on < 8 && c.wait < 9) { this.follow(c, o, Math.max(0.3, on + 0.5), o.speed, 1); continue; } // their lane runs out: one of them, then one of us
        if (on > 0.8 && on < 16) { this.slowTo(c, Math.max(0.5, o.speed), on, 'let in'); if (on < 5 && v < 3) this.follow(c, o, on + 0.8, o.speed, 1); }
      }
      if (o.begging > 3.5 && !c.two && !c.big && c.wavesFor > -4) this.waveThrough(c, o);
      const side = roomy + (o.two && !c.two && v > 3 ? 0.45 : 0);
      let at = cor.reach(side, o.x, o.y, o.z, o.heading, o.hl, o.hw, horizon);
      if (at === Infinity) {
        // Not in the way yet, but coming across?
        if (o.speed < 0.6 || Math.abs(Math.sin(o.heading - c.heading)) < 0.12) continue;
        const t = 0.7 * o.speed; at = cor.reach(side, o.x + Math.sin(o.heading) * t, o.y, o.z - Math.cos(o.heading) * t, o.heading, o.hl, o.hw, 14 + v); if (at === Infinity) continue;
      }
      cor.dirAt(at, dir); const cos = dir.x * Math.sin(o.heading) - dir.z * Math.cos(o.heading), along = o.speed * cos;
      if (cos > 0.2 && at - c.nose < 2.5 && this.goesFirst(c, o, cos)) continue;
      if (at < 22 + v) {
        const close = cor.reach(tight, o.x, o.y, o.z, o.heading, o.hl, o.hw, horizon);
        if (close > at + 1.2) { // it will be tight, but it fits
          if (Math.abs(along - v) > 1.5 || o.speed < 0.5) this.slowTo(c, c.siren ? 5 : c.two ? 3.2 : 2 + 1.6 * c.temper.hurry, at - c.nose - 1, 'squeeze');
          if (close === Infinity) continue; at = close;
        }
      }
      // Leave room to steer out from behind something that is not going anywhere.
      const room = o.about ? 6 : o.halt?.stopped && o.halt.kind !== 'bus' && v > 0.5 ? (c.two ? 1 : 3.4) : 0;
      this.follow(c, o, Math.max(0.3, at - c.nose - room), Math.max(-2, along), cos);
    }
  }

  /** Which way someone is about to turn, or is turning: -1 left, 1 right, 0 straight on. */
  turning(c: Car, within = 12): number { let d = -c.s - c.nose; for (const p of c.plan) { if (d > within) return 0; if (p.link) { const t = p.link.turn; if (t !== 'straight') return t === 'left' ? -1 : 1; } d += p.len; } return 0; }

  /**
   * Shoulder to shoulder: do I go before them? Both drivers work it out the same way, so exactly one waits. Someone turning
   * across another's bows lets them go if they are alongside the front half; otherwise it is whoever has their nose in front.
   */
  private goesFirst(c: Car, o: Car, cos: number): boolean {
    const sx = Math.sin(c.heading), sz = -Math.cos(c.heading), dx = o.x - c.x, dz = o.z - c.z, off = Math.sign(-dx * sz + dz * sx), nose = c.hl - o.hl * cos - (dx * sx + dz * sz); // how far my front is past theirs
    if (nose < -o.length * cos - 0.2 || nose > c.length + 0.2) return false; // one behind the other, not alongside
    const mine = this.turning(c), theirs = this.turning(o), iCut = mine !== 0 && off === mine, theyCut = theirs !== 0 && -off === theirs;
    if (iCut !== theyCut) return iCut ? nose > c.length * 0.55 : nose > -o.length * 0.55;
    return nose > 0.15 || (nose > -0.15 && c.id < o.id);
  }

  /** Someone facing me is stuck behind something on their side. Stop short and flash them through, if I am that sort of person and it costs me nothing. */
  private waveThrough(c: Car, o: Car): void {
    if (Math.cos(o.heading - c.heading) > -0.7 || (c.waves !== o.id && (c.temper.courtesy < 0.45 || c.wavesFor < 0))) return;
    const on = (o.x - c.x) * Math.sin(c.heading) - (o.z - c.z) * Math.cos(c.heading), stop = on - c.hl - o.hl - 17; if (on < 12 || on > 60) return;
    if (c.waves !== o.id) { if ((c.speed * c.speed) / (2 * Math.max(0.5, stop)) > 1.9) return; c.waves = o.id; c.wavesFor = 9; }
    if (c.wavesFor > 0) this.stopIn(c, Math.max(0, stop), 'after you');
  }

  /** People in the road. They are allowed to be there; it is the driver who stops. */
  private people(c: Car, horizon: number): void {
    const { roadPeds, peds } = this.sc, r = Math.min(horizon, 40) / 2 + 3, n = roadPeds.near(c.fx + Math.sin(c.heading) * (r - 3), c.fz - Math.cos(c.heading) * (r - 3), r, this.pbuf);
    for (let i = 0; i < n; i++) {
      const p = peds[this.pbuf[i]]; if (!p || (p.x - c.x) * Math.sin(c.heading) - (p.z - c.z) * Math.cos(c.heading) < c.hl - 0.15) continue; // beside me, not in front
      const still = p.speed < 0.3, now = this.cor.reachCircle(c.hw + (still ? 0.2 : 0.35), p.x, p.y, p.z, 0.3, horizon); let at = now;
      if (still && now === Infinity) { const by = this.cor.reachCircle(c.hw + 0.9, p.x, p.y, p.z, 0.3, horizon); if (by < Infinity) this.slowTo(c, 6.5, by - c.nose - 1, 'person'); continue; } // on the white line, waiting for the other half
      if (p.speed > 0.3) { // where they will be when I get there
        const t = Math.min(2.2, Math.hypot(p.x - c.x, p.z - c.z) / Math.max(2, c.speed));
        at = this.cor.reachCircle(c.hw + 0.5, p.x + Math.sin(p.heading) * p.speed * t, p.y, p.z - Math.cos(p.heading) * p.speed * t, 0.3, horizon);
        if (now < 6 + c.nose) at = Math.min(at, now);
      }
      if (at === Infinity) continue;
      // Someone just standing there: wait, toot, then edge forward until they take the hint. They always do.
      if (c.wait > 7 + 6 * c.temper.courtesy && p.speed < 0.4) { if (now < c.nose + 4) this.sc.horn(c, 'hurry', 0.3); c.edging = 4; }
      if (c.edging > 0 && p.speed < 0.6) { this.slowTo(c, 0.7, 0, 'person'); continue; }
      this.stopIn(c, Math.max(0, at - c.nose - 1.2), 'person');
    }
  }

  /** The player: the only one on the road who might do anything at all. */
  private player(c: Car): void {
    const cab = this.sc.host.cab, cor = this.cor, side = c.hw + 0.3 + 0.015 * c.speed, v = c.speed, at = this.cabAt;
    const ex = cab.x - c.fx, ez = cab.z - c.fz, sx = Math.sin(c.heading), sz = -Math.cos(c.heading), front = ex * sx + ez * sz, across = -ex * sz + ez * sx;
    if (front < 0 && Math.abs(across) < 1.3) return; // right behind me: their problem
    if (v < 2 && Math.abs(cab.speed) < 1 && this.beside(c, 1)) return; // flank to flank: drive on, and be out of their way
    // Coming straight at me on my side of the road: get over.
    if (cab.speed > 3 && front > 4 && front < 10 + 2.2 * cab.speed && Math.abs(across) < 2.6 && Math.cos(cab.heading - c.heading) < -0.8) { c.shy2 = 1; c.slow = 3; c.slowFor = 0.4; c.urge = Math.max(c.urge, 4); }
    // They have been sitting there a while and would like to come across. Leave them a gap: once, and not for ever.
    if (this.sc.cabAsks && c.temper.courtesy > 0.35 && c.let !== this.sc.cabAsks && !c.two && Math.abs(across) > 1.4 && Math.abs(across) < 6) {
      const room = front - c.nose - 5.5; if (c.lets > 0 ? room > -4 : room > 0 && room < 24 && (v * v) / (2 * Math.max(0.5, room)) < 1.9) { if (!c.lets) c.lets = 8; this.stopIn(c, Math.max(0, room), 'after you'); if ((c.lets -= 0.1) <= 0.1) { c.lets = 0; c.let = this.sc.cabAsks; } } else c.lets = 0;
    }
    if (this.sc.cabTurn.on) this.keepOut(c, front);
    const looks = Math.hypot(cab.vx, cab.vz) < 0.3 && Math.abs(cab.yawRate) < 0.05 ? 1 : AHEAD.length; // standing still: where it is now is where it will be
    for (let k = 0; k < looks; k++) {
      const x = at[k * 3], z = at[k * 3 + 1], h = at[k * 3 + 2], hit = cor.reach(side, x, cab.y, z, h, CAB_L, CAB_W, 60); if (hit === Infinity) continue;
      const gap = hit - c.nose; cor.dirAt(hit, dir); const along = cab.vx * dir.x + cab.vz * dir.z;
      if (k === 0) {
        const close = cor.reach(c.hw + 0.05, x, cab.y, z, h, CAB_L, CAB_W, 60);
        if (close > hit + 1.2) { this.slowTo(c, 2.4, gap - 1, 'squeeze'); if (close === Infinity) continue; }
        // Somebody turning round in the road needs the length of a car to do it in.
        // They have backed off for the player already, who is still in the same place: no closing up again.
        const gave = c.passing !== cab && Math.hypot(cab.x - c.roomX, cab.z - c.roomZ) < 0.5;
        this.follow(c, cab, (this.sc.cabAcross && c.passing !== cab) || gave ? Math.max(0.3, gap - (gave ? 4 : 5)) : this.sc.cabStill > 2.5 && v > 0.5 && gap > 2.5 ? gap - 2.2 : gap, Math.max(-3, along), dir.x * Math.sin(cab.heading) - dir.z * Math.cos(cab.heading)); return;
      }
      const mine = v * AHEAD[k] + 0.5 * Math.max(0, c.acc) * AHEAD[k] * AHEAD[k];
      if (mine + 1.5 > gap) {
        this.follow(c, cab, Math.max(0.3, gap), Math.max(0, along), 0);
        const need = (v * v) / (2 * Math.max(0.5, gap)); if (need > 2.5 && Math.hypot(cab.vx, cab.vz) > 2) { c.urge = Math.max(c.urge, need); c.dodge = -(x - c.fx) * sz + (z - c.fz) * sx > 0 ? -1 : 1; c.dodgeFor = 1.2; } // brake, and twitch away
        return;
      }
    }
  }

  /** The player's cab touches me, or nearly, but only at the side: going straight on (`way` 1) or back (-1) takes me no closer. */
  private beside(c: Car, way: number): boolean {
    const { cab } = this.sc.host, sx = Math.sin(c.heading) * way, sz = -Math.cos(c.heading) * way; if (Math.abs(cab.x - c.x) + Math.abs(cab.z - c.z) > 12) return false;
    const gap = (d: number): number => boxGap(c.x + sx * d, c.z + sz * d, c.heading, c.hl, c.hw, cab.x, cab.z, cab.heading, CAB_L, CAB_W), now = gap(0); return now < 0.6 && gap(0.6) > now - 0.03 && gap(1.6) > now - 0.03;
  }

  /** The player is turning round: stop short of where that will take them, and do not close up until it is done. Whoever is alongside already gets out of the way forwards. */
  private keepOut(c: Car, front: number): void {
    const { cabTurn: t, host: { cab } } = this.sc, at = this.cor.reachCircle(c.hw + 0.2, t.x, cab.y, t.z, TURN_ROOM, 60); if (at === Infinity) return; const v = c.speed, room = at - c.nose;
    if (room > 0.2 && (v * v) / (2 * room) < 4.5) { this.stopIn(c, room, 'after you'); return; }
    const left = front - c.nose - CAB_L - 0.8; if (left > 0 && (v * v) / (2 * Math.max(0.3, left)) < 6) this.stopIn(c, Math.min(left, 0.2 + (v * v) / 8), 'after you');
  }

  // ---- Junctions, crossings and stops ----

  private junctions(c: Car, horizon: number): void {
    const { signals } = this.sc, plan = c.plan; let d = -c.s - c.nose; // front bumper to the start of plan[j]
    for (let j = 0; j < plan.length && d < horizon; d += plan[j].len, j++) {
      const seg = plan[j];
      if (seg.cuts.length) this.crossings(c, seg, d);
      if (c.halt && c.halt.seg === seg) { const to = d + c.halt.s; if (c.halt.stopped) this.stopIn(c, 0, 'halt'); else if (to > -2.5) this.stopIn(c, to, 'halt'); }
      if (!seg.link) {
        if (j === plan.length - 1 && d + seg.len < horizon && !(c.script && c.script.done)) this.stopIn(c, d + seg.len - 0.6, c.want ? 'lane' : 'end');
        continue;
      }
      const p = -d;
      if (p < 1.2 && !(p > 0.4 && c.pass === seg)) { // still at the line
        const line = d - c.shy - (j ? this.sc.net.setback(seg.link.from) : 0), why = this.mustWait(c, seg, j, d, signals.link(seg.link));
        if (why) { this.stopIn(c, line, why); if (c.pass === seg) c.pass = null; return; }
      }
      const at = this.hold(c, seg, p);
      if (at < Infinity) { this.stopIn(c, at <= 1.6 ? d - c.shy - (j ? this.sc.net.setback(seg.link.from) : 0) : at + d, 'give way'); if (p < 0) { if (c.pass === seg) c.pass = null; return; } }
      else if (c.pass !== seg && d < (c.speed * c.speed) / 3 + 3 && c.leadGap > d + 1) { c.pass = seg; c.passTick = this.sc.tick; c.denied = 0; }
      if (at < Infinity) return;
    }
  }

  /** A reason to wait at the line, or ''. */
  private mustWait(c: Car, seg: Seg, j: number, d: number, light: number): string {
    const k = seg.link!, t = c.temper, need = (c.speed * c.speed) / (2 * Math.max(0.2, d));
    if (c.siren) { if (light !== GREEN) this.slowTo(c, 4.5, d, 'red'); return ''; }
    if (light !== GREEN) {
      const late = light === AMBER && (need > 2.6 + 1.2 * t.cheek || (t.cheek > 0.6 && need > 1.1));
      const early = light === RED_AMBER && t.cheek > 0.55 && c.speed < 2 && this.sc.signals.untilGreen(k) < 0.9;
      const jump = (light === RED || light === RED_AMBER) && c.two && t.cheek > 0.62 && c.wait > 2 && this.emptyRoad(c, seg);
      const nudged = c.shoved < 1 && c.wait > 1.2 && this.emptyRoad(c, seg); // blue lights right behind and nothing coming: get out of the way
      if (!late && !early && !jump && !nudged) return light === AMBER ? 'amber' : 'red';
    }
    if (d < 14 && this.abreast(c, seg)) return 'give way';
    if (c.bully <= 0 && this.sc.net.crossed(seg) && !this.roomBeyond(c, j, d)) { c.denied += 0.1; if (c.denied > 9 && c.lead === this.sc.host.cab && this.sc.cabStill > 9 && this.elsewhere(c, k) && this.replan(c, k.id)) c.denied = 0; return 'keep clear'; }
    return '';
  }

  /** Nobody goes round a bend side by side with a bus: its tail and somebody's nose would meet half way. Whoever has the nose in front goes first. */
  private abreast(c: Car, seg: Seg): boolean {
    if (c.two || this.sc.net.bendOf(seg) < 0.35) return false; const { cars, grid, net } = this.sc, { lanes } = net.graph, from = lanes[seg.link!.from]; if (from.left < 0 && from.right < 0) return false;
    const sx = Math.sin(c.heading), sz = -Math.cos(c.heading), n = grid.near(c.x + sx * 5, c.z + sz * 5, 17, this.buf);
    for (let i = 0; i < n; i++) {
      const o = cars[this.buf[i]]; if (o === c || o.two || !(o.big || c.big) || (o.speed < 0.3 && o.wait > 4)) continue; const p = o.plan[0], l = p.lane ?? (p.link ? lanes[p.link.from] : null); if (!l || l.edge !== from.edge || l.dir !== from.dir || l.id === from.id) continue;
      const on = (o.x - c.x) * sx + (o.z - c.z) * sz, nose = on + o.hl - c.hl; if ((nose > 0.5 || (nose > -0.5 && o.id < c.id)) && on - o.hl < c.hl + 1.2) { c.yieldsTo = o.id; return true; }
    }
    return false;
  }

  /** Is there another way out of this lane worth taking: a proper road that leads somewhere? */
  private elsewhere(c: Car, not: LaneLink): boolean {
    const { net, router } = this.sc; if (c.way) return false;
    for (const k of net.graph.lanes[not.from].links) { const to = net.graph.lanes[k.to], e = net.graph.edges[to.edge]; if (k === not || k.turn === 'uturn' || e.cls === 'service' || net.dirId(to) === net.dirId(net.graph.lanes[not.to]) || net.deadEnd(net.dirId(to), c.priv) || !router.open(k, styleOf(c), c.priv && !c.big)) continue; return true; }
    return false;
  }

  /** Nothing at all coming on any path that touches this one. For people who think red lights are advice. */
  private emptyRoad(c: Car, seg: Seg): boolean {
    for (const m of this.sc.net.meetsOf(seg)) for (let i = 0; i < m.other.busy; i++) { const o = m.other.users[i] as Car; if (o !== c && m.other.usersAt[i] > -25 && !(o.speed < 0.3 && o.why === 'red')) return false; }
    for (const k of seg.cuts) if (k.crossing.walkers.some((w) => w.on)) return false;
    const cab = this.sc.host.cab; return Math.hypot(cab.x - c.x, cab.z - c.z) > 25 || cab.speed < 0.5;
  }

  /** Room to get right across the junction at `plan[j]` and off the other side. */
  private roomBeyond(c: Car, j: number, d: number): boolean {
    const t = c.temper, plan = c.plan; if (c.two || c.pass === plan[j]) return true;
    const stub = plan[j + 1]?.lane ? plan[j + 1].len < c.length + 1.5 : false; if (t.courtesy < 0.3 && t.cheek > 0.25 && !stub && !plan[j].link!.yieldTo.length && Math.hypot(this.sc.host.cab.x - c.x, this.sc.host.cab.z - c.z) > 70) return true; // the sort who blocks the box, though not under the nose of a cabbie who would tell them what they are
    const here = plan[j - 1]; if (here && here.len < c.length + 1.5 && (c.tail || j > 1 || c.s < c.length)) return true; // already in it: stopping here would only be worse
    let end = d + plan[j].len, k = j + 1;
    // A lane too short to stand in is part of the junction: the next light has to be with us as well.
    while (k < plan.length && !plan[k].link && plan[k].len < c.length + 1.5) { const n = plan[k + 1]; if (!n?.link) break; if (c.denied < 90 && c.wait < 100 && !this.sc.signals.open(n.link, eta(end + plan[k].len, c.speed, c.body.acc, Math.max(3, Math.min(c.cruise, 9))))) return false; end += plan[k].len + n.len; k += 2; }
    if (c.leadGap === Infinity || this.lanes.canPass(c)) return true;
    // Every green light wasted makes a driver less particular about where their tail ends up.
    return c.leadGap + this.reach(c.lead) > end + (c.length + 0.4) * clamp(1.15 - c.denied / 30, 0.45, 1);
  }

  /** How much further something is going to get before it has to stop, as far as anyone can tell from behind it. */
  private reach(o: Mover | null, depth = 0): number {
    if (!o) return 60; if (!(o instanceof Car)) return o.speed > 2.5 ? 30 : Math.max(0, o.speed) * 2;
    if (o.back > 0 || o.halt?.stopped || o.shock > 0) return 0;
    let far = Math.min(60, Math.max(0, o.stopGap)); if (o.lead && depth < 4) far = Math.min(far, Math.max(0, o.leadGap - 1) + this.reach(o.lead, depth + 1)); return far;
  }

  /** Is anyone who could come along `m.other` able to use it now? */
  private live(m: Meet): boolean { return this.sc.signals.link(m.other.link!) !== RED; }

  /**
   * Where on this link the front has to wait for traffic on paths that cross it, in metres from its start, or Infinity to
   * go. All the crossings up to the next safe place to stand are taken together, so nobody ends up half way over.
   */
  private hold(c: Car, seg: Seg, p: number): number {
    const meets = this.sc.net.meetsOf(seg), v = c.speed, a = c.body.acc, top = Math.max(3, Math.min(c.cruise, 9)), going = c.pass === seg;
    let stop = Infinity;
    for (const m of meets) {
      if (p - c.length > m.a1 || p > m.a0 + 0.4 || m.a0 >= stop) continue;
      if (m.kin && !m.merge) continue; // lanes of my own road crossing over: follow and look sideways, as anywhere on the road
      if (going && p + (v * v) / 8 > m.a0 - 0.4) continue; // too late to stop now
      const tIn = eta(m.a0 - p, v, a, top), tOut = eta(m.a1 - p + c.length, v, a, top), us = m.other.users as Car[], at = m.other.usersAt;
      let wait = false;
      for (let i = 0; i < m.other.busy && !wait; i++) if (us[i] !== c && at[i] - us[i].length <= m.b1) { wait = this.givesTo(c, us[i], m, seg.len - p, at[i], tIn, tOut, going); if (wait) c.yieldsTo = us[i].id; }
      if (!wait && c.bully <= 0 && m.rank <= 0 && this.playerComing(c, seg, m, tIn, tOut)) wait = true;
      if (wait) stop = m.a0;
    }
    if (stop === Infinity) return stop;
    // Then back up to somewhere that is not in the path of anyone who could come.
    const spare = 0.7 + (c.big ? 0.4 : 0) + Math.abs(c.aim) * 0.6; stop -= spare;
    for (let i = meets.length - 1; i >= 0; i--) { const m = meets[i]; if (m.a0 - spare < stop && m.a1 > stop - c.length && p < m.a0 && this.live(m)) stop = m.a0 - spare; }
    return Math.max(0, stop);
  }

  /** Does `c` have to let `o` through where their paths meet? `left` is what remains of my link, `q` how far `o` is along its own. */
  private givesTo(c: Car, o: Car, m: Meet, left: number, q: number, tIn: number, tOut: number, going: boolean): boolean {
    const inside = q > m.b0 - 0.3; if (c.siren && !inside) return false;
    // Standing in the middle and going nowhere: then what matters is whether there is room to get by, not whose turn it is.
    if (inside && c.bully > 0 && o.speed < 0.3) return false; // somebody has to; the corridor check still stops me touching them
    if (inside && o.speed < 0.3 && o.wait > 1.5 && this.cor.reach(c.hw + 0.16, o.x, o.y, o.z, o.heading, o.hl, o.hw) === Infinity) return false;
    if (m.merge) {
      const oLeft = m.other.len - q, gap = left - oLeft - o.length;
      if ((inside || o.pass === m.other) && gap > 0.3) { this.follow(c, o, gap + 0.2, o.speed, 1); return false; } // zip in behind
      if (inside) return oLeft <= left || !going;
    }
    if (inside && c.bully > 0) return false;
    if (inside) return !(o.speed > 1.5 && eta(m.b1 - q + o.length, o.speed, o.body.acc, 8) + 0.4 < tIn);
    const { signals } = this.sc, light = signals.link(m.other.link!), held = (o.why === 'red' || o.why === 'amber') && m.other.link!.signal >= 0 && q < 1.5;
    if (light === RED && !o.siren && o.pass !== m.other) return false;
    // Somebody without right of way has been sitting there long enough, and has somewhere to go: after you. A promise is kept until they are through.
    if (m.rank > 0 && !going && !o.two && o.leadGap > 2.5) {
      if (c.favour === o.id && c.favourFor > 0) { c.gives = o.id; return true; }
      if (o.why === 'give way' && c.temper.courtesy > 0.45 && o.plead > (this.nearCab(o) ? 3.5 : 7) && (c.speed < 4.5 ? tIn > 0.8 : tIn > 1 + c.speed / 4)) { c.gives = c.favour = o.id; c.favourFor = 5; return true; }
    }
    // How far will they get? A queue going nowhere is no reason to wait.
    const far = q + Math.min(held && light !== AMBER ? Infinity : o.stopGap, o.leadGap + Math.max(0, o.leadV) * 2.5); if (far < m.b0) return false;
    const late = light === RED_AMBER ? signals.untilGreen(m.other.link!) + 0.5 : 0, top = Math.max(3, o.cruise);
    const oIn = late + eta(m.b0 - q, o.speed, o.body.acc, top), oOut = late + eta(m.b1 - q + o.length, o.speed, o.body.acc, top);
    if (o.siren) return oIn < tOut + 3;
    let rank: number = m.rank;
    if (rank === 0) {
      const theirs = o.pass === m.other;
      rank = going && theirs ? (c.passTick < o.passTick || (c.passTick === o.passTick && c.id < o.id) ? 1 : -1) : going ? 1 : theirs ? -1 : tIn < oIn - 0.4 || (Math.abs(tIn - oIn) <= 0.4 && c.id < o.id) ? 1 : -1;
    }
    if (rank > 0) return false;
    if (o.gives === c.id) return false;
    if (c.bully > 0) return false;
    const spare = c.temper.gap * clamp(1.15 - c.plead / 16, 0.3, 1.15);
    return !(tOut + spare < oIn) && !(oOut + 0.4 < tIn);
  }

  private nearCab(o: Car): boolean { const { cab } = this.sc.host; return Math.abs(o.x - cab.x) < 40 && Math.abs(o.z - cab.z) < 40; }

  /** The same question about the player, who has no plan we can read: only a position and a speed. */
  private playerComing(c: Car, seg: Seg, m: Meet, tIn: number, tOut: number): boolean {
    const cab = this.sc.host.cab, p = seg.path.at((m.a0 + m.a1) / 2, pt), dx = p.x - cab.x, dz = p.z - cab.z; if (dx * dx + dz * dz > 3600 || Math.abs(p.y - cab.y) > 3) return false;
    const fx = Math.sin(cab.heading), fz = -Math.cos(cab.heading), on = dx * fx + dz * fz, side = Math.abs(-dx * fz + dz * fx);
    if (cab.speed < 0.8) return false; // stopped: the corridor check deals with it if it is in the way
    if (on < -CAB_L - 1 || side > 2 + 0.04 * Math.abs(on)) return false;
    // Coming from behind along my own lane does not count.
    if (Math.cos(cab.heading - c.heading) > 0.8 && (cab.x - c.x) * Math.sin(c.heading) - (cab.z - c.z) * Math.cos(c.heading) < 0) return false;
    const first = (on - CAB_L - 1) / cab.speed, last = (on + CAB_L + 1) / cab.speed;
    return first < tOut + c.temper.gap * 0.6 && last > tIn - 0.2;
  }

  /** Crossings on `plan[j]`, whose start is `d` metres from the front bumper. */
  private crossings(c: Car, seg: Seg, d: number): void {
    for (const k of seg.cuts) {
      const w = k.crossing, to = d + k.s; if (to < -1) continue;
      const stop = to - 2.4 - c.shy * 0.6;
      if (w.signal >= 0 && stop > -1 && !c.siren) { // lights of its own, with no other line to stop at
        // Late out of the junction and the green man is up already: stop short if there is time, unless that leaves my tail in everyone's way.
        const caught = stop > 0.3 && !c.tail && this.sc.signals.walk(w) !== 'stop', light = caught ? RED : this.sc.signals.atCrossing(w, seg), need = (c.speed * c.speed) / (2 * Math.max(0.2, stop));
        if (light !== GREEN && !(light === AMBER && need > 2.6 + 1.2 * c.temper.cheek) && need < 8) this.stopIn(c, Math.max(0, stop), light === AMBER ? 'amber' : 'red');
      }
      if (w.walkers.length && stop > -1.2) {
        const half = (c.hw + 0.6) / w.length, tMe = Math.max(0, to - 1.5) / Math.max(1.5, c.speed), brake = (c.speed * c.speed) / (2 * Math.max(0.3, stop));
        for (const q of w.walkers) {
          const off = (k.u - q.u) * q.dir; if (off < -half) continue; // been and gone
          const tIn = (Math.max(0, off - half) * w.length) / Math.max(0.5, q.speed), tOut = ((off + half) * w.length) / Math.max(0.5, q.speed);
          let wait: boolean;
          if (q.on) wait = w.kind === 'zebra' ? !(w.island && off * w.length > w.length / 2 + 1 && tIn > 3) : tIn < tMe + 2.2 && tOut > tMe - 0.6;
          else wait = w.kind === 'zebra' ? brake < 2.6 && c.temper.cheek < 0.8 : w.kind === 'informal' && c.speed < 3 && c.temper.courtesy > 0.72 && tMe < 4 && c.wait < 4 && w.signal < 0;
          // After a while of "no, after you" somebody has to go. Whoever is actually in front of the bumper still stops the car.
          if (wait && brake < 7 && c.held < (q.on ? 9 : 4.5) + 3 * c.temper.courtesy) { this.stopIn(c, Math.max(0, stop), 'crossing'); break; }
        }
      }
      // Do not stop on the stripes.
      if (w.kind !== 'informal' && c.temper.courtesy > 0.25 && !c.two && !c.siren && c.denied < 15 && stop > 0 && c.leadGap < to + 1.5 + c.length + 0.5 && c.leadV < 1.5 && c.leadGap > stop && !this.lanes.canPass(c)) { if (stop < 2) c.denied += 0.1; this.stopIn(c, stop, 'keep clear'); }
    }
  }

  /** How far a two-wheeler could get along another line before something is in the way. Leaves the corridor laid out for that line. */
  free(c: Car, line: number): number {
    const { cars, grid, host } = this.sc, was = c.aim, reach = 26; c.aim = line; this.look(c, reach); c.aim = was; let best = reach;
    const n = grid.near(c.fx + Math.sin(c.heading) * 13, c.fz - Math.cos(c.heading) * 13, 20, this.buf);
    for (let i = 0; i < n; i++) { const o = cars[this.buf[i]]; if (o !== c) { const d = this.cor.reach(c.hw + 0.12, o.x, o.y, o.z, o.heading, o.hl, o.hw, best); if (d < best) best = d; } }
    const cab = host.cab, d = this.cor.reach(c.hw + 0.15, cab.x, cab.y, cab.z, cab.heading, CAB_L, CAB_W, best); return d < best ? d : best;
  }

  /** Metres from the front bumper to a point on the plan, or Infinity. */
  distTo(c: Car, seg: Seg, s: number): number { let d = -c.s - c.nose; for (const p of c.plan) { if (p === seg) return d + s; d += p.len; } return Infinity; }

  // ---- Moving ----

  act(c: Car, dt: number): void {
    this.shunt.rock(c, dt); if (c.two && !c.sliding) { this.shunt.riders.look(c); if (c.hop) { this.shunt.riders.move(c, dt); return; } }
    if (c.sliding) { this.shunt.slide(c, dt); c.speed = 0; c.braking = true; c.why = 'hit'; return; }
    if (c.shock > 0 && (c.back > 0 || c.about || c.shuffle > 0)) { c.speed = c.acc = 0; c.braking = true; c.why = 'hit'; return; } // whatever they were about to do can wait
    if (c.back > 0) { this.reverse(c, dt); return; }
    if (c.about) { this.swing(c, dt); return; }
    if (c.shuffle > 0) { this.sidestep(c, dt); return; }
    const v = Math.max(0, c.speed), b = c.body.dec;
    if (c.lead) c.leadGap -= (v - c.lead.speed * c.leadCos) * dt;
    if (c.stopGap < Infinity) c.stopGap -= v * dt;
    c.capAt = Math.max(0, c.capAt - v * dt);
    // What I would like to do on an empty road.
    let top = Math.max(0.3, Math.min(c.cruise, Math.sqrt(c.cap * c.cap + 3 * c.capAt))); if (c.stopGap < Infinity) top = Math.min(top, 0.5 + Math.sqrt(2.3 * Math.max(0, c.stopGap))); // no racing up to a red light
    const pull = c.body.acc * (0.7 + 0.5 * c.temper.hurry) * (c.urged > 0 ? 1.35 : 1);
    let a = v < top ? pull * (1 - (v / top) ** 4) : -Math.min(3.2, (v - top) * 1.4);
    // Somebody in a hurry pulls away with the one in front, not after them.
    if (c.lead) { const off = c.urged > 0 && v < 3 && c.leadCos > 0.8 ? 0.9 * Math.max(0, c.lead.speed) : 0; a = Math.min(a, this.idm(c, c.leadGap + off, c.lead.speed * c.leadCos)); }
    if (c.stopGap < Infinity) {
      const g = c.stopGap - 0.12;
      if (g <= 0.05) a = Math.min(a, -Math.max(1.2, v * 4)); else { const need = (v * v) / (2 * g), w = clamp((need / b - 0.45) / 0.3, 0, 1); a = Math.min(a, a * (1 - w) - need * 1.04 * w); if (g < 1.2) a = Math.min(a, (g * 0.9 - v) * 2.5); }
    }
    if (c.shock > 0) { a = -6; c.why = 'hit'; }
    a = clamp(a, -9, 4);
    const down = a < -4 ? 60 : 12, up = 4; c.acc = clamp(a, c.acc - down * dt, c.acc + up * dt); if (v < 0.05 && a <= 0) c.acc = Math.min(0, c.acc);
    c.speed = Math.max(0, v + c.acc * dt); if (c.speed < 0.03 && c.acc <= 0) c.speed = 0;
    if (c.speed > 0.9) { c.peek((c.speed * c.speed) / 17); if (this.blocked(c)) { c.speed = Math.max(0.3, Math.min(c.speed, v - 8.8 * dt)); c.acc = Math.min(c.acc, -6); c.why = 'blocked'; } } // about to touch: stand on the brakes
    if (c.speed > 0) { c.propose(dt); const o = this.blocked(c); if (o === c) c.snag += 2 * dt; if (o && this.runsInto(c, o, v)) { /* and that is a bang */ } else if (o) { this.saves++; if (c.speed > 2) this.savesFast++; c.jam += dt; if (c.jam > 0.5 && c.speed < 0.8 && this.wriggle(c, 0.45 * dt)) { c.speed = 0.45; c.acc = 0; c.commit(dt); } else { c.speed = 0; c.acc = 0; } c.why = 'blocked'; } else { c.commit(dt); if (c.jam > 0) c.jam = Math.max(0, c.jam - dt * (c.speed > 0.4 ? 1.5 : 0.2)); } }
    c.braking = c.acc < -0.5 || (c.speed < 0.3 && c.why !== 'go');
  }

  /**
   * Too late to stop: a car at speed does not turn to stone a hair short of the bumper in front. It runs into it, with the speed the brakes have left it.
   * Only for the player's cab, whose own physics take it from there, and for somebody who has just been hit. In ordinary traffic nobody gets this far.
   */
  private runsInto(c: Car, o: Mover, v: number): boolean {
    if (v < 1.2 || c.two || c.script) return false; const { cab } = this.sc.host, other = o as Car;
    if (o === cab) { if (boxGap(c.x, c.z, c.heading, c.hl, c.hw, cab.x, cab.z, cab.heading, CAB_L, CAB_W) < -0.05) return false; c.speed = v; c.commit(1 / 60); return true; }
    if (o === c || other.two || !(other.sliding || (other.shock > 0 && Math.abs(other.speed) < 0.5))) return false; c.speed = v; this.shunt.skid(c); c.shock = Math.max(c.shock, 1.2); return true;
  }

  /** Corner to corner with something: is there any way to turn the wheel that gets me `d` metres on, or back, without touching? Leaves the step laid out if so. */
  private wriggle(c: Car, d: number): boolean {
    const was = c.steer, lock = c.body.lock * 0.8;
    for (const s of d < 0 ? [0, 0.3 * lock, -0.3 * lock, 0.7 * lock, -0.7 * lock] : [0, lock, -lock, 0.5 * lock, -0.5 * lock]) {
      c.steer = s; c.peek(d); if (this.blocked(c)) continue; const a = c.body.axle, x = c.nfx - Math.sin(c.nh) * a, z = c.nfz + Math.cos(c.nh) * a;
      if (c.snag >= 5 || !this.shunt.inWall(x, c.y, z, c.nh, c.hl, c.hw) || this.shunt.inWall(c.x, c.y, c.z, c.heading, c.hl, c.hw)) return true;
    }
    c.steer = was; return false;
  }

  // ---- Turning round ----

  /** At the end of a dead end: a turn in the road, the way you were taught. False if there is no room for one. */
  turnRound(c: Car): boolean {
    const seg = c.plan[0], back = c.length - c.nose; if (c.big || c.two || c.about || !seg.lane || seg.free(-1, c.s - back, c.s + c.nose) + seg.free(1, c.s - back, c.s + c.nose) < 5.4 || Math.abs(c.y - this.sc.host.map.terrain(c.x, c.z)) > 1.6) return false;
    const i = seg.path.seg(c.s); c.about = { to: Math.atan2(-seg.path.dx[i], seg.path.dz[i]), gear: 1, points: 0, pause: 0.6 }; c.halt = null; c.pass = null; c.want = null; c.passing = null; return true;
  }
  /** Right lock to the far kerb, left lock back, and again until it points the other way. */
  private swing(c: Car, dt: number): void {
    const t = c.about!, { map } = this.sc.host; c.why = 'turning round'; c.lead = null; c.stopGap = Infinity; c.wait = 0; c.braking = t.pause > 0; c.indicator = 1; c.speed = 0; if ((t.pause -= dt) > 0) return;
    const lock = c.body.lock * 0.97 * t.gear; c.steer += clamp(lock - c.steer, -1.9 * dt, 1.9 * dt); if (Math.abs(lock - c.steer) > 0.35) return; const d = 1.15 * t.gear * dt; c.peek(d);
    const a = c.body.axle, x = c.nfx - Math.sin(c.nh) * a, z = c.nfz + Math.cos(c.nh) * a, fx = Math.sin(c.nh), fz = -Math.cos(c.nh); let free = !this.shunt.inWall(x, c.y, z, c.nh, c.hl, c.hw) || this.shunt.inWall(c.x, c.y, c.z, c.heading, c.hl, c.hw); // unless it is in one already
    // Bumpers may hang over the kerb, wheels not.
    if (free) for (const on of [c.hl - 0.55, -c.hl + 0.6]) for (const off of [-c.hw, c.hw]) if (!isRoad(map.surface(x + fx * on - fz * off, z + fz * on + fx * off)) && isRoad(map.surface(c.x + Math.sin(c.heading) * on + Math.cos(c.heading) * off, c.z - Math.cos(c.heading) * on + Math.sin(c.heading) * off))) free = false;
    if (free && this.blocked(c)) { t.pause = 0.4; if (++t.points % 12) return; free = false; } // somebody is standing there: wait for them, but not for ever
    if (free && this.sc.peds.some((p) => Math.abs(p.x - x) < 5 && Math.abs(p.z - z) < 5 && Math.abs(p.y - c.y) < 2.5 && pointBox(p.x, p.z, x, z, c.nh, c.hl, c.hw) < 0.35 && pointBox(p.x, p.z, c.x, c.z, c.heading, c.hl, c.hw) >= 0.35)) { t.pause = 0.8; if (++t.points % 8) return; free = false; } // the same for people: whoever is chatting there may do so all evening
    if (!free) { t.gear = t.gear > 0 ? -1 : 1; t.pause = 0.45; t.points += 4; if (t.points > 60) this.halfRound(c, t.to); return; }
    c.speed = 1.15 * t.gear; c.fx = c.nfx; c.fz = c.nfz; c.heading = c.nh; c.settle();
    if (Math.cos(c.heading - t.to) > 0.95) { c.about = null; c.speed = 1; c.trail.length = 0; c.tail = null; c.goal = -1; this.shunt.lost(c); c.astray = 4; }
  }

  /** It will not go any further round. Most of the way is good enough: drive on from there. Hardly begun, back out instead. */
  halfRound(c: Car, to: number): void {
    c.about = null; if (Math.cos(c.heading - to) < 0 && this.retreat(c)) return;
    c.trail.length = 0; c.tail = null; c.goal = -1; this.shunt.lost(c); c.astray = 8;
  }

  // ---- Backing up ----

  /** Metres of clear road behind the back bumper, up to `far`. */
  behind(c: Car, far: number): number {
    const { cars, grid, host, peds, roadPeds } = this.sc, sx = -Math.sin(c.heading), sz = Math.cos(c.heading), cor = this.cor; cor.clear(); cor.add(c.x, c.y, c.z); cor.add(c.x + sx * (c.hl + far), c.y, c.z + sz * (c.hl + far));
    let best = c.hl + far; const n = grid.near(c.x + sx * (c.hl + far / 2), c.z + sz * (c.hl + far / 2), far / 2 + 8, this.buf);
    for (let i = 0; i < n; i++) { const o = cars[this.buf[i]]; if (o !== c) best = Math.min(best, cor.reach(c.hw + 0.15, o.x, o.y, o.z, o.heading, o.hl, o.hw, best)); }
    const cab = host.cab; if (!this.beside(c, -1)) best = Math.min(best, cor.reach(c.hw + 0.25, cab.x, cab.y, cab.z, cab.heading, CAB_L, CAB_W, best));
    const m = roadPeds.near(c.x + sx * (c.hl + far / 2), c.z + sz * (c.hl + far / 2), far / 2 + 2, this.pbuf); for (let i = 0; i < m; i++) { const p = peds[this.pbuf[i]]; if (p) best = Math.min(best, cor.reachCircle(c.hw + 0.4, p.x, p.y, p.z, 0.3, best)); }
    return Math.max(0, best - c.hl);
  }

  /** Asks for a few metres of reverse. False when there is no room. */
  backUp(c: Car, metres: number, pause: number, hold = c.siren ? 0 : 2.2 + 1.5 * c.temper.courtesy): boolean {
    if (c.back > 0) return true;
    let free = this.behind(c, metres + 0.6) - 0.6; if (free < 0.9) return false;
    // Standing askew, straight back is into whatever stands beside the road.
    const p = c.plan[0].path; if (apart(c.heading, Math.atan2(p.dx[c.hint], -p.dz[c.hint])) > 0.35 && !this.shunt.touches(c.x, c.y, c.z, c.heading, c.hl, c.hw)) { for (let d = 0.4; d <= free + 0.2; d += 0.4) if (this.shunt.touches(c.x - Math.sin(c.heading) * d, c.y, c.z + Math.cos(c.heading) * d, c.heading, c.hl, c.hw)) { free = d - 0.6; break; } if (free < 0.9) return false; }
    c.back = Math.min(metres, free); c.backWait = pause; c.backHold = hold; c.pass = null; return true;
  }

  /** Up a dead end with nowhere to turn: line up the way it came in, to reverse along. False if it does not remember it, or is standing across the road. */
  retreat(c: Car): boolean {
    const at = c.plan[0].path, on = at.seg(c.s); if (apart(c.heading, Math.atan2(at.dx[on], -at.dz[on])) > 0.9) return false;
    let i = c.trail.length - 1; while (i >= 0 && !(c.trail[i].link && c.trail[i - 1]?.lane && c.trail[i - 1].len > c.length + 3)) i--; if (i < 1 || c.retreat) return false;
    const pts: number[] = [], add = (p: Seg): void => { for (let k = 0; k < p.path.n; k++) pts.push(p.path.x[k], p.path.y[k], p.path.z[k]); }, road = c.trail[i - 1]; let before = 0;
    for (let k = i - 1; k < c.trail.length; k++) { add(c.trail[k]); before += c.trail[k].len; } const here = c.plan[0]; add(here);
    const line = new Seg(-1, new Path(pts), null, null, here.edge, here.dir); line.leftRoom = here.leftRoom; line.rightRoom = here.rightRoom;
    c.retreat = { seg: road, s: Math.max(c.length - c.nose + 0.5, road.len - c.nose - 2.5) }; c.plan = [line]; c.s += before; c.hint = 0; c.back = c.s - c.retreat.s; c.backWait = 1.5; c.halt = null; c.tail = null; c.pass = null; return c.back > 0;
  }
  /** Somebody who was going back along the way it came and is not any more: on with the nearest lane that suits how it is standing. */
  ashore(c: Car): void {
    c.retreat = null; c.back = 0; if (c.plan[0].id >= 0 || c.script) return; const { net } = this.sc, e = net.graph.nearestEdge(c.fx, c.fz, { maxDist: 18, hintY: c.y }); if (!e) return; let best = Infinity, on: Seg | null = null, at = 0;
    for (const id of net.graph.edges[e.edge].lanes) { const s = net.lane(id), q = s.path.project(c.fx, c.fz, s.len / 2, s.len, s.len), i = s.path.seg(q), turn = apart(c.heading, Math.atan2(s.path.dx[i], -s.path.dz[i])), score = Math.abs(s.path.lateral(c.fx, c.fz, q, i)) + turn * 5; if (net.allows(net.dirId(s.lane!), c.priv) && score < best) { best = score; on = s; at = q; } }
    if (!on) return; c.trail.length = 0; c.plan = [on]; c.s = at; c.hint = on.path.seg(at); c.lat = on.path.lateral(c.fx, c.fz, at, c.hint); c.route = [on.id]; c.leg = 0; c.goal = -1; c.way = null; c.busRoute = -1; this.extend(c);
  }
  /** Back on the road it turned off: carry on as if nothing had happened. */
  private rejoin(c: Car): void {
    const { seg } = c.retreat!; c.retreat = null; c.trail.length = 0; c.plan = [seg]; c.s = seg.path.project(c.fx, c.fz, seg.len - 3, seg.len, 5); c.hint = seg.path.seg(c.s); c.lat = seg.path.lateral(c.fx, c.fz, c.s, c.hint); c.route = [seg.id]; c.leg = 0; c.goal = -1; c.way = null; this.extend(c);
  }
  /** Is anything coming along the road I am about to back into? */
  private roadBehindClear(c: Car): boolean {
    const r = c.retreat!, end = r.seg.path.at(r.seg.len, pt), x = end.x, z = end.z; if (Math.hypot(x - c.x, z - c.z) > c.hl + 9) return true;
    for (const o of this.sc.cars) if (o !== c && o.speed > 1 && Math.hypot(o.x - x, o.z - z) < 7 + 3 * o.speed && (x - o.x) * Math.sin(o.heading) - (z - o.z) * Math.cos(o.heading) > -2) return false;
    const cab = this.sc.host.cab; return !(Math.abs(cab.speed) > 1 && Math.hypot(cab.x - x, cab.z - z) < 7 + 3 * Math.abs(cab.speed));
  }

  private reverse(c: Car, dt: number): void {
    c.why = 'reversing'; c.braking = false; c.lead = null; c.stopGap = Infinity;
    if (c.speed > 0.05) { c.speed = Math.max(0, c.speed - 3 * dt); c.propose(dt); if (this.blocked(c)) c.speed = 0; else c.commit(dt); return; }
    if (c.backWait > 0) { c.backWait -= dt; c.speed = 0; return; }
    if (c.retreat && this.sc.tick % 6 === 0 && !this.roadBehindClear(c)) { c.backWait = 1.2; c.speed = 0; return; }
    const clear = this.sc.tick % 4 === c.id % 4 ? this.behind(c, 2.5) : 1; if (clear < 0.35) { if (c.retreat) c.backWait = 1; else if ((c.backFor -= 0.3) > 0) c.backWait = 0.3; else c.back = 0; c.speed = 0; return; }
    c.speed = Math.max(-1.3, c.speed - 1.2 * dt); if (c.back < 0.5) c.speed = Math.max(c.speed, -0.6);
    c.proposeBack(dt, c.speed); if ((this.blocked(c) && !this.wriggle(c, c.speed * dt)) || this.backsInto(c)) { if (c.retreat) c.backWait = 1; else if ((c.backFor -= 0.3) > 0) c.backWait = 0.3; else c.back = 0; c.speed = 0; return; }
    c.commitBack(); c.back += c.speed * dt; if (c.back <= 0) { c.back = 0; c.speed = 0; if (c.retreat) this.rejoin(c); else c.ponder = c.backHold; c.wait = 0; }
  }

  /** A rail, a post or a wall behind, however thin. */
  private backsInto(c: Car): boolean { const a = c.body.axle; return !c.retreat && this.shunt.touches(c.nfx - Math.sin(c.nh) * a, c.y, c.nfz + Math.cos(c.nh) * a, c.nh, c.hl, c.hw) && !this.shunt.touches(c.x, c.y, c.z, c.heading, c.hl, c.hw); }

  /** Backing up only helps if the others then go: whoever was held up by `c` stops being polite for a few seconds. */
  private wave(c: Car, o: Car | undefined): void { if (o) o.bully = 6; for (const k of this.sc.cars) if (k !== c && k.yieldsTo === c.id && k.why === 'give way') k.bully = 6; }

  private sidestep(c: Car, dt: number): void {
    c.shuffle -= dt; c.speed = 0; c.acc = 0; c.why = 'shuffling'; const d = 0.55 * dt;
    c.nfx = c.fx + (c.shuffleX - Math.sin(c.heading) * 0.35) * d; c.nfz = c.fz + (c.shuffleZ + Math.cos(c.heading) * 0.35) * d; c.nh = c.heading;
    if (this.blocked(c) || this.shunt.inWall(c.nfx - Math.sin(c.nh) * c.body.axle, c.y, c.nfz + Math.cos(c.nh) * c.body.axle, c.nh, c.hl, c.hw)) { c.shuffle = 0; return; }
    const p = c.plan[0].path; c.fx = c.nfx; c.fz = c.nfz; c.s = p.project(c.fx, c.fz, c.s, 1, 0.5, c.hint); c.hint = p.seg(c.s, c.hint); c.lat = p.lateral(c.fx, c.fz, c.s, c.hint); c.line = c.lat; c.settle();
    if (c.shuffle <= 0) c.ponder = 1.5;
  }

  /**
   * Two vehicles have ended up nose to flank and neither can move. One of them backs up, as they would in life: the one who
   * is stuck if there is room behind, else the one in the way, else whoever is behind.
   */
  unjam(c: Car): void {
    if (c.jam < 1.2) return; c.jam = 0.4;
    const o = this.sc.cars.find((k) => k.id === c.blockedBy), at: Mover | null = o ?? c.against; if (o && (Math.abs(o.speed) > 0.3 || o.back > 0)) return;
    const side = at ? ((at.x - c.x) * Math.cos(c.heading) + (at.z - c.z) * Math.sin(c.heading) > 0 ? -1 : 1) : 0; if (side) { c.dodge = side; c.dodgeFor = 5; }
    // Easy on two wheels: put a foot down and walk it to one side.
    if (c.two && at && c.shuffle <= 0) { this.walkAside(c, side); return; }
    if (o?.two && o.shuffle <= 0) { this.walkAside(o, (c.x - o.x) * Math.cos(o.heading) + (c.z - o.z) * Math.sin(o.heading) > 0 ? -1 : 1); return; }
    if (this.backUp(c, 2.6, 0.5)) { this.wave(c, o); return; }
    if (o && this.backUp(o, 2.4, 0.8)) { this.wave(o, c); if (c.temper.hurry > 0.5) this.sc.horn(c, 'hurry', 0.4); return; }
    // Hemmed in, both of them: then the whole queue has to.
    if (this.shuffleBack(c)) this.wave(c, o); else if (o && this.shuffleBack(o)) this.wave(o, c);
  }

  /** Goes back a little for the player, taking everyone behind along if need be, and stays there. Not again for a cab that has not moved since. */
  giveRoom(c: Car, metres = 4): boolean {
    const { cab } = this.sc.host; if (Math.hypot(cab.x - c.roomX, cab.z - c.roomZ) < 0.5 && !this.sc.cabTurn.on && c.nosed <= 3 && !(this.sc.cabAcross && c.room <= 0)) return false;
    if (this.behind(c, 3.6) < 3 || !this.backUp(c, metres, 0.2, 0)) if (!(metres > 2.6 && this.shuffleBack(c, Math.min(4, metres))) && !this.shuffleBack(c) && !this.backUp(c, metres, 0.2, 0)) return false; c.passing = null; c.passRest = Math.max(c.passRest, 5); c.room = 14; c.roomX = cab.x; c.roomZ = cab.z; return true;
  }
  /** Until they have gone past, or away, or have had long enough. */
  leaveRoom(c: Car, dt: number): void { c.shy2 = Math.max(c.shy2, 0.4); c.shySide = -1; const { cab } = this.sc.host, dx = cab.x - c.x, dz = cab.z - c.z, sx = Math.sin(c.heading), sz = -Math.cos(c.heading); if (dx * sx + dz * sz < 0 || Math.hypot(dx, dz) > c.hl + 11 || (Math.cos(cab.heading - c.heading) > 0.7 && cab.speed > 1)) c.room = 0; else c.room -= dt; }

  /** Everyone behind goes back a couple of metres (`by`), starting with the last, up to the first who has the room. */
  shuffleBack(c: Car, by = 2.2): boolean {
    const line = [c]; let last = c;
    while (this.behind(last, by + 1.2) < by + 0.2) { const b = this.follower(last); if (!b || line.length > 9 || line.includes(b) || b.halt?.stopped || b.siren || b.back > 0 || b.sliding || Math.abs(b.speed) > 0.5) return false; line.push(b); last = b; }
    line.forEach((b, i) => { const turn = line.length - 1 - i; b.back = by; b.backWait = 0.4 + 0.9 * turn; b.backFor = 4 + turn; b.backHold = i ? 1.5 : 3; b.pass = null; b.passing = null; }); return true;
  }
  walkAside(c: Car, side: number): void { c.shuffle = 1.6; c.shuffleX = Math.cos(c.heading) * side; c.shuffleZ = Math.sin(c.heading) * side; }

  /** The vehicle right behind this one. */
  private follower(c: Car): Car | null {
    const { cars, grid } = this.sc, sx = -Math.sin(c.heading), sz = Math.cos(c.heading), n = grid.near(c.x + sx * c.length, c.z + sz * c.length, 10, this.buf); let best: Car | null = null, near = 6;
    for (let i = 0; i < n; i++) { const o = cars[this.buf[i]]; if (o === c || Math.cos(o.heading - c.heading) < 0.5) continue; const on = (o.x - c.x) * sx + (o.z - c.z) * sz - c.hl - o.hl, off = Math.abs(-(o.x - c.x) * sz + (o.z - c.z) * sx); if (on > -1 && on < near && off < 1.8) { near = on; best = o; } }
    return best;
  }

  /** The last line of defence: would this move put me into something, or deeper into it? */
  private blocked(c: Car): Mover | null {
    c.blockedBy = 0; c.against = null;
    const { cars, grid, peds, roadPeds, host } = this.sc, a = c.body.axle, nx = c.nfx - Math.sin(c.nh) * a, nz = c.nfz + Math.cos(c.nh) * a, n = grid.near(nx, nz, c.hl + 6.2, this.buf);
    if (host.streetRules?.blocked(nx, c.y, nz, c.nh, c.hl, c.hw)) return c;
    for (let i = 0; i < n; i++) {
      const o = cars[this.buf[i]]; if (o === c || c.truce.has(o.id) || Math.abs(o.y - c.y) > 2.8) continue;
      const m = c.slim > 0 ? SLIM : 0, w = o.hw - (o.slim > 0 ? SLIM : 0), g = boxGap(nx, nz, c.nh, c.hl - m, c.hw - m, o.x, o.z, o.heading, o.hl, w);
      if (g < -0.015 && g < boxGap(c.x, c.z, c.heading, c.hl - m, c.hw - m, o.x, o.z, o.heading, o.hl, w) - 1e-6) { c.blockedBy = o.id; c.against = o; return o; }
    }
    if ((c.astray > 0 || Math.abs(c.lat - c.aim) > 1.1) && c.snag < 5 && this.shunt.inWall(nx, c.y, nz, c.nh, c.hl, c.hw) && !this.shunt.inWall(c.x, c.y, c.z, c.heading, c.hl, c.hw)) return c;
    // Knocked out of its lane, there may be a rail or a row of posts beside it, too thin for that.
    if (c.astray > 0 && c.snag < 5 && this.shunt.touches(nx, c.y, nz, c.nh, c.hl, c.hw) && !this.shunt.touches(c.x, c.y, c.z, c.heading, c.hl, c.hw)) return c;
    const cab: CabState = host.cab;
    if (Math.abs(cab.y - c.y) < 2.8 && Math.abs(cab.x - nx) < c.hl + 3 && Math.abs(cab.z - nz) < c.hl + 3) { const g = boxGap(nx, nz, c.nh, c.hl, c.hw, cab.x, cab.z, cab.heading, CAB_L, CAB_W); if (g < 0.02 && g < boxGap(c.x, c.z, c.heading, c.hl, c.hw, cab.x, cab.z, cab.heading, CAB_L, CAB_W) - 1e-6) { c.against = cab; return cab; } }
    const m = roadPeds.near(nx, nz, c.hl + 0.6, this.pbuf);
    for (let i = 0; i < m; i++) {
      const p = peds[this.pbuf[i]]; if (!p || Math.abs(p.y - c.y) > 2.5) continue; const sx = Math.sin(c.heading), sz = -Math.cos(c.heading), dx = p.x - c.x, dz = p.z - c.z, on = dx * sx + dz * sz; if (on < 0 || pointBox(p.x, p.z, nx, nz, c.nh, c.hl + 0.1, c.hw + 0.1) >= 0.25) continue;
      const now = pointBox(p.x, p.z, c.x, c.z, c.heading, c.hl, c.hw); if (now <= 0.02) continue;
      // Standing beside the car is not standing in front of it: only a flank that is about to brush them counts.
      if (on < c.hl - 0.1 && Math.abs(-dx * sz + dz * sx) > c.hw - 0.02) { const then = pointBox(p.x, p.z, nx, nz, c.nh, c.hl, c.hw); if (then > 0.03 || then >= now) continue; } return p;
    }
    return null;
  }
}

/** Angle between two headings, 0 to pi. */
export const apart = (a: number, b: number): number => Math.abs(wrapAngle(a - b));
