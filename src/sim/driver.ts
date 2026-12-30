import { NO_INPUT, wrapAngle, type CabInput, type EdgePos, type GroundHit, type P2, type Place, type Route, type SimWorld, type Vehicle } from '../contracts';
import { DT, Feet, Hands, NO_SHIFT, shiftAt, stopSpeed } from './driver/control';
import { Junctions } from './driver/junction';
import { BEND, MID, NOSE, STEP, headingAt, nearest, newLine, newRoom, roomAt, roundThese, type Path, type Pose } from './driver/path';
import { TOP_UP, buildLeg, extendLeg, inspect, isCliff, joinAt, kerbside, lengthen, offMap, otherSide, pointOn, roomFor, routeFacing, survey, whereIs, type Leg, type Mark, type Survey } from './driver/road';
import { SpeedPlan, braking, firmly, styleOf, type Style } from './driver/speed';
import { Traffic } from './driver/traffic';
import { TurnPlanner, type Arc } from './driver/turn';
import { roadGrip } from './vehicle/grip';

export interface DriverOptions {
  /** 0 a chauffeur with a sleeping baby on board, 0.5 a good cabbie, 1 flat out with no regard for limits or comfort but still no crashes. */ hurry?: number;
  /** Obey signals. */ signals?: boolean; /** Try to get past stationary or slow vehicles. */ overtake?: boolean;
}
export type DriverStatus = 'idle' | 'driving' | 'waiting' | 'arrived' | 'stuck';
export interface Driver {
  readonly status: DriverStatus; /** Metres left to go. */ readonly remaining: number; /** Why it is slowing or waiting, in a few plain words, for debugging and the dev page. */ readonly why: string; readonly route: Route | null;
  /** Without a `stop` it pulls in to the kerb where the route ends. */ follow(route: Route, stop?: { x: number; z: number; heading: number }): void;
  /** Plans a route from where the cab is. False if there is none. */ goTo(to: P2 | EdgePos | Place): boolean;
  cancel(): void;
  /** Call once per tick, then pass the result to world.step. The same object is returned every time. */ drive(): CabInput;
}
export const createDriver = (world: SimWorld, o: DriverOptions = {}): Driver => new Cabbie(world, o);

/** On the road, in the middle of a manoeuvre, in a Savoy swing, braking before turning round, waiting for a quiet moment to turn, or not driving. */
type Mode = 'idle' | 'leg' | 'arcs' | 'swing' | 'slow' | 'wait' | 'arrived';

/**
 * One cabbie. A route is surveyed once (`road`), cut into parts wherever it doubles back, and driven a leg at a time: a smooth path for the back
 * axle with a speed for every point of it. Whatever steering alone cannot do (turning round, tight corners, being boxed in) is a manoeuvre: a
 * few arcs worked out by the planner, after which it joins the road again from wherever it ended up.
 */
class Cabbie implements Driver {
  route: Route | null = null; why = ''; status: DriverStatus = 'idle';
  private readonly style: Style; private readonly hands = new Hands(); private readonly feet = new Feet(); private readonly plan = new SpeedPlan(); private readonly junctions: Junctions; private readonly traffic: Traffic; private planners: TurnPlanner | null = null;
  private readonly input: CabInput = { ...NO_INPUT }; private mode: Mode = 'idle'; private ticks = 0; /** Grip of ordinary road today, with the tyres we have. */ private grip = 1;
  // Where we are going. `parts` are stretches of the surveyed line, `done` how far along it we have got: a route may pass the same corner twice.
  private revision?: number;
  private target: P2 | EdgePos | Place | null = null; private stop: Pose | null = null; private road: Survey | null = null; private parts: { from: number; to: number }[] = []; private part = 0; private done = 0;
  /** Point of the route to aim for beyond an obstruction, or 0. */ private beyond = 0; /** Streets found to be blocked, and those beyond a blockage in the one we are in. */ private readonly shut = new Set<number>(); private ahead: number[] = [];
  // The leg being driven: the most speed and the kind of ground at each point, and where to stop for others.
  private leg: Leg | null = null; private cap = new Float64Array(0); private ground = new Uint8Array(0); private fresh = true; private halt = Infinity; private haltWhy = ''; private pullOut = 0; private horn = 0;
  // The manoeuvre being done: arcs still to come, the one being followed, or the heading to swing to.
  private arcs: Arc[] = []; private line: Path | null = null; private lineEnd = 0; private gear: 1 | -1 = 1; /** Which way to swing, or 0 to leave the whole turn to the cab. */ private swingTo = 0; private swingSide: -1 | 0 | 1 = 0; private timer = 0; /** Moves made since we last got going: after a few we stop being fussy. */ private shuffles = 0;
  /** Where along the leg the road turns out to be too narrow for us. */ private wall = Infinity; /** A change of plan to make once we are clear of the next junction, and the route it is for if that is new. */ private later: { go: () => void; route: Route | null } | null = null;
  /** The light we are coming up to: its stop line, for when we are not following a leg. */ private bar: { mark: Mark; x: number; z: number; heading: number } | null = null;
  // Patience, in seconds: trying to move and failing, waiting for a quiet moment, stuck behind something parked, nose to nose with someone, and held up just short of the stop.
  private still = 0; private wait = 0; private jam = 0; private facing = 0; private short = 0; /** Times in a row it has failed to move, metres driven since, and whether the Savoy turn was what failed. */ private trouble = 0; private free = 0; private plain = false;

  constructor(private readonly world: SimWorld, private readonly o: DriverOptions) { this.style = styleOf(o.hurry ?? 0.5); this.junctions = new Junctions(world, this.style, o.signals ?? true); this.traffic = new Traffic(world, this.style, o.overtake ?? true); }
  /** Made when first needed: it is the one part of a driver that takes much memory. */
  private get planner(): TurnPlanner { return (this.planners ??= new TurnPlanner(this.world.map)); }
  private get last(): boolean { return this.part === this.parts.length - 1; }

  get remaining(): number {
    if (this.later?.route) return this.later.route.length; if (!this.road || this.mode === 'arrived') return 0; const { leg, parts, part } = this; let m = leg ? Math.max(0, leg.end - this.hands.s) + (leg.more < 0 ? 0 : parts[part].to - leg.more) * STEP : 0;
    for (let i = part + (leg ? 1 : 0); i < parts.length; i++) m += (parts[i].to - parts[i].from) * STEP; return m;
  }

  follow(route: Route, stop?: { x: number; z: number; heading: number }): void {
    const end = stop ?? this.kerbAtEnd(route), go = (): void => { this.route = route; this.stop = end; const road = this.scout(route, end); if (road || !this.again()) this.begin(route, end, road ?? survey(this.world.map, route, end)); };
    this.target = null; this.trouble = 0; if (this.settled) go(); else this.hold(go, route);
  }
  goTo(to: P2 | EdgePos | Place): boolean {
    if (this.revision !== this.world.streets?.revision) {
      this.shut.clear(); this.revision = this.world.streets?.revision;
    }
    const was = this.target; this.target = to; this.trouble = 0;
    if (this.find(to, this.settled)) return true;
    this.target = was; return false;
  }
  cancel(): void { this.route = this.road = this.leg = this.line = this.target = this.stop = this.later = null; this.mode = 'idle'; this.status = 'idle'; this.why = ''; }

  /** Whether this is a moment to change course: not in a junction, nor so near one that we could not stop for a light that is red the new way. */
  private get settled(): boolean {
    const { s, lat } = this.hands, v = Math.abs(this.world.cab.speed), reach = v < 1 ? -1 : 7 + 0.5 * v + (v * v) / 5; if (this.mode !== 'leg' || Math.abs(lat) > 6) return true;
    return !this.junctions.gates.some((g) => g.mark.kind === 'junction' && s < g.out && g.line - s < reach);
  }
  /** Leaves a change of plan until then. */
  private hold(go: () => void, route: Route | null): void { this.later = { go, route }; if (route) { this.route = route; this.status = 'driving'; } }

  // --- Working out where to go -------------------------------------------------------------------------------------------------

  private find(to: P2 | EdgePos | Place, now = true): boolean {
    const { map, cab } = this.world, { graph } = map, here = whereIs(map, cab.x, cab.y, cab.z, cab.heading, cab.edge); if (!here) return false;
    let edge: number, t: number, dir: 1 | -1 | 0 = 0, stop: Pose | null = null;
    if ('stop' in to) { ({ edge, t } = to.stop); dir = Math.cos(pointOn(graph.edges[edge], t).heading - to.stop.heading) >= 0 ? 1 : -1; if (roomFor(map, to.stop)) stop = to.stop; } // or somewhere near it, if a parked car is in the way
    else if ('edge' in to) ({ edge, t } = to);
    else { const near = graph.nearestEdge(to.x, to.z, { profile: 'cab' }); if (!near) return false; ({ edge, t } = near); const e = graph.edges[edge]; dir = !e.cabBack ? 1 : !e.cab ? -1 : near.side === 'left' ? 1 : -1; } // pull up on that side of the road
    if (!stop && dir) { const k = kerbside(map, edge, t, dir); stop = k; t = k.t; }
    for (;;) {
      const r = this.way(here, { edge, t }, dir), known = this.shut.size; if (!r) return false; if (!now) { this.hold(() => this.again(), r); return true; }
      const end = stop ?? this.kerbAtEnd(r), road = this.scout(r, end); if (road) { this.begin(r, end, road); return true; } if (this.shut.size === known) return false;
    }
  }
  /** Looks a route over before taking it. Null if we would not fit through somewhere on it, which is remembered so that the next one avoids it. */
  private scout(route: Route, stop: Pose): Survey | null { const { map } = this.world, road = survey(map, route, stop), walls = inspect(map, road); for (const e of walls) this.shut.add(e); return walls.length ? null : road; }
  /** A route that stays on the map and out of streets we could not get through. If there is none ahead, back across the road and away. */
  private way(from: EdgePos, to: EdgePos, dir: 1 | -1 | 0): Route | null {
    const { map, cab } = this.world, avoid = new Set<number>(offMap(map)); for (const e of this.shut) avoid.add(e); for (const e of this.ahead) avoid.add(e); avoid.delete(from.edge); avoid.delete(to.edge);
    const r = routeFacing(map, from, to, dir, cab.heading, avoid); if (r || !avoid.size) return r; const back = otherSide(map, cab.x, cab.y, cab.z, cab.heading); return back && routeFacing(map, back, to, dir, cab.heading + Math.PI, avoid);
  }
  private kerbAtEnd(route: Route): Pose {
    const { map } = this.world, p = route.pts, n = p.length, last = route.steps[route.steps.length - 1], near = map.graph.nearestEdge(p[n - 3], p[n - 1], { hintY: p[n - 2] });
    return kerbside(map, last.edge, near?.edge === last.edge ? near.t : last.dir === 1 ? map.graph.edges[last.edge].length : 0, last.dir);
  }
  private begin(route: Route, stop: Pose, road: Survey): void {
    const { cab, weather, tuning } = this.world, p: { from: number; to: number }[] = (this.parts = []); let from = 0; this.route = route; this.stop = stop; this.road = road; this.later = null;
    for (const b of road.backs) { if (b.from > from + 4) p.push({ from, to: b.from }); from = b.to; } p.push({ from, to: road.line.n - 1 });
    // Sent up a dead end only to turn round in it? Turn round here instead.
    if (p.length > 1 && route.steps[0].edge === route.steps[1]?.edge) { p[1].from = Math.max(p[1].from, nearest(road.line, cab.x, cab.z, p[1].from, p[1].to, 4) - 4); p.shift(); }
    this.part = this.beyond = this.done = this.shuffles = 0; this.status = 'driving'; this.grip = roadGrip(weather) * Math.min(1.6, tuning.grip); this.setOff();
  }
  /** Lost or stuck: work it out again from here, keeping the destination. False if there is no other way. */
  private again(): boolean {
    const { target, route, stop, world: { map, cab } } = this; if (target) return this.find(target); if (!route || !stop) return false;
    const last = route.steps[route.steps.length - 1], p = route.pts, n = p.length, near = map.graph.nearestEdge(p[n - 3], p[n - 1], { hintY: p[n - 2] }), here = whereIs(map, cab.x, cab.y, cab.z, cab.heading, cab.edge); if (!near || !here) return false;
    for (;;) { const r = this.way(here, near, near.edge === last.edge ? last.dir : 0), known = this.shut.size, road = r && this.scout(r, stop); if (r && road) { this.begin(r, stop, road); return true; } if (!r || this.shut.size === known) return false; }
  }

  /** The very road we are on turns out to be blocked: find a way that starts by going back. */
  private turnBack(): boolean {
    const { map: { graph }, map, cab } = this.world, here = whereIs(map, cab.x, cab.y, cab.z, cab.heading, cab.edge); if (!here) return false;
    const e = graph.edges[here.edge], node = Math.cos(pointOn(e, here.t).heading - cab.heading) >= 0 ? e.b : e.a; this.ahead = graph.nodes[node].edges.filter((id) => id !== e.id); const ok = this.again(); this.ahead = []; return ok;
  }

  /** Where the cab is about to be, once what it is doing now has taken effect. */
  private pose(): Pose { const c = this.world.cab, t = 0.12; return { x: c.x + c.vx * t, z: c.z + c.vz * t, heading: c.heading + c.yawRate * t }; }
  /** Vehicles standing about nearby. */
  private boxes(): Vehicle[] { const c = this.world.cab; return this.world.vehicles.filter((v) => Math.abs(v.x - c.x) < 24 && Math.abs(v.z - c.z) < 24 && Math.abs(v.y - c.y) < 2.5 && v.speed < 1); }

  // --- Getting going, and manoeuvres -------------------------------------------------------------------------------------------

  /** Joins the next part of the route if steering will do it, and works out a manoeuvre if not. */
  private setOff(): void {
    const { road, world: { map, cab }, style, last, stop } = this; if (!road) return; const p = this.parts[this.part], v = Math.abs(cab.speed), was = this.leg, at = this.pose(); this.leg = this.line = null;
    if (stop && v < 1 && (last || !this.shuffles) && this.nearlyThere(stop)) return;
    // Look for the road from about where we last were on it.
    const to = last ? Math.max(p.from + 1, p.to - 8) : p.to, lo = Math.min(to - 1, Math.max(p.from, this.beyond, this.done - 40)), here = nearest(road.line, at.x, at.z, lo, Math.min(to, lo + 260), 4), start = Math.min(to - 1, Math.max(lo, here - 10)), tried = this.shuffles > 0;
    // After a manoeuvre, take what we planned for even if we did not end up exactly there.
    const join = joinAt(road.line, start, to, at, Math.min(tried ? BEND * 1.12 : BEND, (style.lat * 9.81) / Math.max(1, v * v)), tried ? 5 : Math.max(style.hurry < 0.3 ? 9 : 6.5, v * 1.5));
    if (join >= 0) {
      const shape = (): Leg => buildLeg(map, road.line, p.from, join, p.to, at, last ? stop : null), leg = this.beyond ? roundThese(this.boxes(), shape) : shape(); let clear = true; for (let i = 0; i < Math.min(leg.end / STEP, 30); i++) if (leg.path.room[i] < 0.04 || Math.abs(leg.path.k[i]) > LOCK) clear = false;
      if (clear || this.shuffles > 3) { this.start(leg); this.check(0); return; }
    }
    if (v > 3) { this.mode = 'slow'; this.why = 'slowing to turn round'; this.leg = was; return; } // still on the old path meanwhile
    if (this.shuffles > 16) { this.shuffles = 0; this.trouble++; if (this.again()) return; }
    const { planner } = this; planner.look(at.x, cab.y, at.z, this.boxes(), Math.hypot(road.line.x[here] - cab.x, road.line.z[here] - cab.z) > 9 || this.trouble > 2 ? 2 : 1);
    const askew = Math.abs(wrapAngle(headingAt(road.line, Math.min(to, start + 12)) - at.heading)), back = (most: number): Arc[] | null => { const d = askew < 0.6 ? planner.backwards(at, road.line, start, to, BEND * 0.95, most) : 0; return d ? [{ dir: -1, bend: 0, length: d, savoy: false }] : null; };
    const arcs = back(2) ?? planner.plan(at, road.line, start, to, BEND * 0.95, 0.14 + 0.25 * Math.max(0, 1 - this.grip), !this.plain) ?? back(16) ?? planner.plan(at, road.line, start, to, BEND, 0.03, !this.plain);
    // The cab's own Savoy turn shuffles round in spaces too tight for our plans, so if all we need is to face the other way, leave it to that.
    this.arcs = arcs ?? (!this.plain && askew > 2 ? [{ dir: 1, bend: 0, length: Math.PI, savoy: true }] : this.wayOut(at)); this.move();
  }
  /** At the stop already, or close enough to roll back to it, or as near as we are going to get. */
  private nearlyThere(stop: Pose): boolean {
    const { cab, map } = this.world, dx = cab.x - stop.x, dz = cab.z - stop.z, s = Math.sin(stop.heading), c = Math.cos(stop.heading), past = dx * s - dz * c, side = Math.abs(dx * c + dz * s); if (this.shuffles > 6 && Math.hypot(dx, dz) < 8) { this.finish(); return true; }
    if ((!this.target && (this.route?.length ?? 0) > 25) || side > 0.6 || Math.abs(wrapAngle(cab.heading - stop.heading)) > 0.12) return false; // a route may well be a loop that ends where it starts
    if (Math.abs(past) < 1) { this.finish(); return true; } if (past < 0 || past > 8 || this.shuffles) return false;
    for (let d = 0.5; d < past + 0.5; d += 0.5) { const x = cab.x - s * d, z = cab.z + c * d; if (this.traffic.taken(x, z, stop.heading, cab.y) || roomAt(map, x - s * MID, cab.y, z + c * MID, stop.heading, ROOM).solid < 0.05) return false; }
    this.part = this.parts.length - 1; this.arcs = [{ dir: -1, bend: 0, length: past, savoy: false }]; this.move(); return true;
  }
  private finish(): void { const { later } = this; if (later) { this.leg = null; this.mode = 'wait'; this.later = null; later.go(); return; } this.mode = 'arrived'; this.status = 'arrived'; this.why = 'arrived'; this.leg = this.line = null; this.feet.hold(); }
  /** No plan at all: whichever short move leaves the most room, preferably the other way from the last one. */
  private wayOut(at: Pose): Arc[] {
    let best: Arc = { dir: this.gear === 1 ? -1 : 1, bend: 0, length: 1.5, savoy: false }, most = -Infinity; const length = 1.6 + 0.7 * Math.min(4, this.trouble);
    for (const dir of [-1, 1] as const) for (const bend of [0, 0.2, -0.2]) {
      let x = at.x - Math.sin(at.heading) * MID, z = at.z + Math.cos(at.heading) * MID, h = at.heading, room = Infinity;
      for (let d = 0; d < length; d += 0.4) { h += bend * 0.4 * dir; x += Math.sin(h) * 0.4 * dir; z -= Math.cos(h) * 0.4 * dir; room = Math.min(room, this.planner.room(x, z, h)); }
      room += (dir === this.gear ? 0 : 0.3) - Math.abs(bend) * 0.1; if (room > most) { most = room; best = { dir, bend, length, savoy: false }; }
    }
    return [best];
  }
  /** Whether the road is clear enough to turn or back up in and then get going. The longer the wait, the more we count on others to lift off. */
  private quiet(seconds = this.wait > 45 ? 1.2 : this.wait > 20 ? 2.5 : 6 - 2.5 * this.style.hurry): boolean { const { cab } = this.world; return this.traffic.quiet(cab.x, cab.y, cab.z, 6, seconds); }
  /** Whether going `metres` forward would take our nose over the line at a light that is not green. */
  private barred(metres: number): boolean { const { bar, world: { cab } } = this; if (!bar || this.o.signals === false) return false; const s = Math.sin(bar.heading), c = Math.cos(bar.heading), d = (bar.x - cab.x) * s - (bar.z - cab.z) * c - NOSE + MID; return d > -0.6 && d < metres && Math.cos(cab.heading - bar.heading) > 0.3 && this.junctions.colour(bar.mark) !== 'green'; }

  /** Starts the next stretch of a manoeuvre, once nobody is coming and no light forbids it. */
  private move(): void {
    const { cab } = this.world, c = this.pose(); if (!this.arcs.length) this.arcs = this.wayOut(c); const a = this.arcs[0]; this.timer = 0; this.still = 0;
    if ((this.mode !== 'arcs' && this.mode !== 'swing' && !this.quiet()) || (a.dir > 0 && this.barred(a.length + 1.5))) { this.mode = 'wait'; this.why = 'waiting to turn round'; return; } this.free = 0; this.shuffles++;
    if (a.savoy) { this.mode = 'swing'; this.swingSide = Math.sign(a.bend) as -1 | 0 | 1; this.swingTo = c.heading + (a.bend ? a.bend * a.length : Math.PI); this.why = 'Savoy turn'; return; }
    const same: Arc[] = []; while (this.arcs.length && this.arcs[0].dir === a.dir && !this.arcs[0].savoy) same.push(this.arcs.shift() as Arc);
    this.line = arcPath(c, cab.y, a.dir, same); this.lineEnd = same.reduce((s, q) => s + q.length, 0); this.gear = a.dir; this.mode = 'arcs'; this.hands.start(this.line, cab, 0); this.feet.reset(Math.abs(cab.speed)); this.why = a.dir > 0 ? 'turning round' : 'backing up';
  }
  /** No way past by steering alone: shuffle until there is one, aiming for the road beyond `past` metres along the leg. False if there is none. */
  private squeezeOut(leg: Leg, past: number): boolean {
    const { planner, road, world: { cab } } = this, at = this.pose(), p = this.parts[this.part], to = this.last ? p.to - 8 : p.to; this.jam = 0; if (!road) return false;
    const from = Math.min(to - 1, leg.on[Math.min(leg.path.n - 1, Math.round(past / STEP))]); planner.look(at.x, cab.y, at.z, this.boxes()); const arcs = planner.plan(at, road.line, from, to, BEND); if (!arcs) return false; this.beyond = from; this.arcs = arcs; if (arcs.length) this.move(); else this.setOff(); return true;
  }
  /** Caught on the wrong side of the road with someone coming: back up and drop in behind whatever we were trying to pass. */
  private tuckIn(leg: Leg): void {
    const { hands, planner, road, world: { cab } } = this, at = this.pose(), p = this.parts[this.part]; if (!road) return; const from = leg.on[Math.max(0, Math.round((hands.s - 16) / STEP))]; planner.look(at.x, cab.y, at.z, this.boxes());
    const arcs = planner.plan(at, road.line, from, this.last ? p.to - 8 : p.to, BEND); if (!arcs?.length) return; this.beyond = 0; this.arcs = arcs; this.move();
  }
  /** Reverse a little, turning the nose towards the open road, then have another go. */
  private backOff(): void { const { cab } = this.world, at = this.pose(); this.planner.look(at.x, cab.y, at.z, this.boxes()); this.gear = 1; this.leg = null; this.arcs = this.wayOut(at); this.move(); }

  // --- Legs --------------------------------------------------------------------------------------------------------------------

  private start(leg: Leg): void {
    const { traffic, world: { cab } } = this, { path } = leg; this.leg = leg; this.mode = 'leg'; this.gear = 1; this.fresh = true; this.still = this.jam = this.facing = 0; this.wall = Infinity; this.hands.start(path, cab, 0); this.feet.reset(Math.max(0, cab.speed));
    traffic.reset(); traffic.road = this.road; traffic.squeezing = this.beyond > 0; this.junctions.reset(this.road as Survey, leg); this.size(leg, 0);
    const j = Math.min(path.n - 1, 24), across = (path.x[j] - path.x[0]) * Math.cos(cab.heading) + (path.z[j] - path.z[0]) * Math.sin(cab.heading); this.pullOut = Math.abs(cab.speed) < 1 && across > 0.7 ? 7 : 0;
  }
  /** Works out how fast each point of a leg may be taken, from index `from` on, and what the road is made of there. */
  private size(leg: Leg, from: number): void {
    const { style, junctions, world: { map } } = this, road = this.road as Survey, { path, on } = leg, n = path.n, cap = new Float64Array(n), ground = new Uint8Array(n), tall = new Float64Array(n); cap.set(this.cap.subarray(0, from)); ground.set(this.ground.subarray(0, from));
    const slow = (a: number, b: number, u: number): void => { for (let i = Math.max(0, a); i < Math.min(n, b); i++) if (u < cap[i]) cap[i] = u; };
    for (let i = from; i < n; i++) { const gap = path.room[i]; cap[i] = Math.min(style.limit(road.mph[on[i]]), gap < 0.4 ? (1.8 + 12.5 * Math.max(0, gap)) * (0.8 + 0.4 * style.hurry) * (1 - Math.min(0.4, 1.6 * Math.abs(path.k[i]))) : 99); // the nose swings out ahead of the wheels, so mind it most in a bend
      ground[i] = map.ground(path.x[i], path.z[i], path.y[i], HIT).surface; tall[i] = HIT.y; }
    // Breaks in the surface: too high a step is as good as a wall, and over a ridge or a crest the wheels should stay on the road.
    for (let i = from + 1; i < n; i++) if (isCliff(tall[i] - tall[i - 1])) for (let j = Math.max(from, i - 7); j <= i; j++) path.room[j] = -1;
    for (let i = from + 3; i < n - 3; i++) { const kink = Math.abs(tall[i + 3] - 2 * tall[i] + tall[i - 3]); if (kink > 0.07) slow(i - 9, i + 5, Math.max(3, Math.sqrt(((0.35 + 0.45 * style.hurry) * 9.81 * 2.25) / kink))); }
    for (let i = Math.max(1, from - 3); i < n - 1; i++) { const swing = Math.abs(path.k[i + 1] - path.k[i - 1]) / (2 * STEP); if (swing > 0.1) slow(i - 3, i + 2, Math.max(1.6, 0.75 / swing)); } // the wheels take time to swing from one lock to the other
    for (const h of road.humps) if (h.at >= on[from] && h.at <= on[n - 1]) { let i = from; while (on[i] < h.at) i++; slow(i - 7, i + 9, style.hump[h.kind]); }
    if (style.hurry < 0.95) for (const c of map.speedCameras) { const i = nearest(path, c.x, c.z, from, n - 1, 8); if (Math.hypot(path.x[i] - c.x, path.z[i] - c.z) < 14 && Math.abs(Math.cos(path.h[i] - c.heading)) > 0.7) slow(i - 36, i + 24, c.limitMph * 0.47); } // everyone in the trade knows where they are
    if (!leg.stop && leg.more < 0) slow(Math.floor(leg.end / STEP) - 2, n, 2.6);
    // Come up to lights at a speed from which there is always time either to stop or to get through on amber.
    const u = 4.4 * firmly(style, this.grip); for (const g of junctions.gates) if (g.mark.signal >= 0) slow(Math.max(from, Math.floor((g.line - 2.6 * u) / STEP)), Math.ceil(g.line / STEP), u);
    this.cap = cap; this.ground = ground;
  }
  /** Shapes the next stretch of road and adds it to the leg. */
  private grow(leg: Leg): void { const road = this.road as Survey, from = Math.max(0, leg.path.n - Math.round(60 / STEP)), more = extendLeg(this.world.map, road.line, leg, this.parts[this.part].to, this.last ? this.stop : null); this.leg = more; this.junctions.extend(road, more, this.hands.s); this.size(more, from); this.check(from); }
  /** Looks along newly shaped road for places we cannot get through, to go another way or at least stop short of them, and corners too tight for normal lock, to stop at and swing round. */
  private check(from: number): void {
    const leg = this.leg as Leg, road = this.road as Survey, { path, on } = leg, n = Math.min(path.n, Math.floor(leg.end / STEP)), first = Math.max(from, 16), home = road.edge[road.edge.length - 1];
    const tight = (i: number): boolean => path.room[i] < 0.06 && (path.room[i] <= -0.12 || roomAt(this.world.map, path.x[i], path.y[i], path.z[i], path.h[i], ROOM).gap < 0.08);
    if (!this.beyond && this.wall === Infinity) for (let i = from, free = from > 0; i < n; i++) {
      if (!tight(i)) { free = true; continue; } if (!free && i < 16) continue; // it is tight right where we stand, but we got in
      this.wall = Math.max(0, i * STEP - 1); const e = road.edge[on[i]]; if (e !== home && e !== road.edge[on[0]] && !this.shut.has(e)) { this.shut.add(e); if (!this.settled) this.hold(() => this.again(), null); else if (this.again()) return; } break;
    }
    for (let i = first; i < n; i++) if (Math.abs(path.k[i]) > LOCK) {
      let j = i; for (let k = i; k < Math.min(n, i + 24); k++) if (Math.abs(path.k[k]) > 0.2) j = k; const p = this.parts[this.part], a = on[Math.max(0, i - 5)], b = on[j] + 4; if (a < on[0] + 8 || b > p.to - 12) continue;
      this.parts.splice(this.part, 1, { from: p.from, to: a }, { from: b, to: p.to }); leg.stop = false; leg.more = -1; leg.end = Math.max(0, i - 5) * STEP - MID; this.size(leg, Math.max(0, i - 40)); return;
    }
  }

  // --- Driving -----------------------------------------------------------------------------------------------------------------

  drive(): CabInput {
    const { world: { cab, weather, tuning }, input, feet, style } = this, mu = (this.grip = roadGrip(weather) * Math.min(1.6, tuning.grip)); this.ticks++;
    input.throttle = input.brake = input.steer = 0; input.savoy = input.reverse = input.horn = false; input.indicator = 0;
    if (this.later && this.settled) { const { go } = this.later; this.later = null; go(); }
    switch (this.mode) {
      case 'idle': case 'arrived': feet.hold(); input.brake = Math.abs(cab.speed) > 1 ? 0.3 : feet.brake; break;
      case 'slow': input.brake = 0.25 + 0.3 * style.hurry; if (this.leg) { this.hands.locate(this.leg.path, cab, 1); input.steer = this.hands.steer(this.leg.path, cab, 1, mu, NO_SHIFT); } if (Math.abs(cab.speed) < 2.4) this.setOff(); break;
      case 'wait': feet.hold(); input.brake = feet.brake; this.status = 'waiting'; this.wait += DT; input.indicator = this.arcs[0]?.bend < 0 ? -1 : 1; if (this.ticks % 10 === 0 && this.quiet() && !(this.arcs[0]?.dir > 0 && this.barred(this.arcs[0].length + 1.5))) { this.status = 'driving'; this.setOff(); } break;
      case 'swing': this.swing(); break;
      case 'arcs': if (this.line) this.crawl(this.line, mu); break;
      case 'leg': if (this.leg && !this.cruise(this.leg, mu) && this.mode === ('leg' as Mode) && this.leg) this.cruise(this.leg, mu); // a change of plan takes effect at once
    }
    return input;
  }

  /** The Savoy turn: the cab does the work, all we do is hold the button, pick the side and let go when it is nearly round. */
  private swing(): void {
    const { world: { cab }, input, swingSide: side, arcs: [arc] } = this, left = wrapAngle(this.swingTo - cab.heading) * (side || 1); this.timer++; input.indicator = side || 1;
    if (Math.abs(left) > (side ? arc.length * Math.abs(arc.bend) : Math.PI) - 0.45 && !this.quiet(this.wait > 90 ? 0.6 : this.wait > 45 ? 1.2 : 1.8)) { this.mode = 'wait'; this.why = 'waiting to turn round'; this.feet.hold(); input.brake = 0.7; return; } // someone has turned up and we have barely started
    input.savoy = true; input.steer = side; input.throttle = side && cab.speed < 2.2 ? 0.3 : 0; this.still = Math.abs(cab.speed) < 0.2 ? this.still + DT : 0;
    if (this.still > (side ? 1.3 : 3) || this.timer > (side ? 330 : 1500)) { this.plain = true; this.trouble++; this.setOff(); return; } // it is not going to happen here
    if (side ? left < Math.min(LET_GO, 0.1 + 0.35 * Math.abs(cab.yawRate)) && left > -1.5 : Math.abs(left) < 0.12 || (this.timer > 60 && !cab.savoy)) { input.savoy = false; input.steer = 0; this.arcs.shift(); this.setOff(); }
  }
  /** Follows a stretch of a manoeuvre at walking pace, in either gear, stopping if anyone gets close. */
  private crawl(path: Path, mu: number): void {
    const { hands, feet, input, style, world, gear: dir } = this, { cab, tuning } = world, v = cab.speed * dir; this.timer++; hands.locate(path, cab, dir); input.reverse = dir < 0;
    const left = this.lineEnd - hands.s, roll = this.arcs[0]?.savoy, want = Math.min((dir > 0 ? 2.6 : 1.8) * (0.75 + 0.5 * style.hurry), roll ? 9 : stopSpeed(left, 1.6, 0.3) + 0.25);
    input.steer = hands.steer(path, cab, dir, mu, NO_SHIFT);
    if (this.timer < 60 * 10 && !this.traffic.quiet(cab.x + Math.sin(cab.heading) * dir * 2, cab.y, cab.z - Math.cos(cab.heading) * dir * 2, 2.6, 0.9)) { feet.hold(); input.brake = feet.brake; return; }
    feet.press(Math.max(0, v), 2.2 * (want - v), 12, tuning.power, tuning.brakes); input.throttle = feet.throttle; input.brake = v < -0.2 ? 0.5 : feet.brake;
    this.still = Math.abs(v) < 0.15 ? this.still + DT : 0; const lost = this.still > 1.6 || this.timer > 60 * 14;
    if (left < 0.12 || lost) { if (lost) this.trouble++; if (!lost && roll) this.move(); else if (Math.abs(v) < 0.4 || lost) this.setOff(); else { input.throttle = 0; input.brake = 0.5; } }
  }

  /** Ordinary driving. False if it changed its mind about where to go and has not touched the controls yet. */
  private cruise(leg: Leg, mu: number): boolean {
    if (leg.more >= 0 && leg.end - this.hands.s < TOP_UP) { this.grow(leg); if (this.leg !== leg) return false; }
    const { hands, feet, input, style, plan, world, traffic } = this, { cab, tuning } = world, { path } = leg; hands.locate(path, cab, 1, traffic.shift);
    const { s } = hands, v = Math.max(0, cab.speed), b = braking(style, mu, world.weather.puddles), late = v * (0.1 + (0.5 * Math.max(0, feet.asked + b)) / style.jerk), left = leg.end - s;
    if (this.fresh || this.ticks % 6 === 0) plan.update(path, this.cap, this.ground, world.weather, s, 30 + v * 2 + (v * v) / b, style, mu, Math.min(1.6, tuning.grip), b, traffic.shift);
    if (this.fresh || this.ticks % LOOK === 0) this.look(leg, s, v, b); this.fresh = false;
    if (leg.stop && this.ticks % 20 === 0 && left < 45 && left > 8 && this.nextBest(leg, left, v, b)) return false;

    // Speed for the road itself. `tyres` is the most they can do, in m/s2: busy turning, they have less to give for going faster or slower. Running wide is a reason to slow down.
    const tyres = mu * 9.81, used = Math.min(1, Math.abs(v * cab.yawRate) / (0.93 * tyres)), haste = this.junctions.haste(s), pull = Math.min(style.accel + haste, (0.5 * tyres * (1 - used * used)) / (1 - 0.2 * mu)), least = -0.85 * tyres * Math.sqrt(Math.max(0.1, 1 - used * used));
    const wide = Math.max(0, Math.abs(hands.lat - shiftAt(traffic.shift, s)) - 0.35), goal = Math.min(plan.at(s + late), traffic.cap, this.later ? 7 : 99) * Math.max(0.5, 1 - 0.4 * wide); this.why = traffic.passing ? 'passing' : 'driving';
    let a = Math.max(-1.3 * b, Math.min(pull, plan.slope(s + late) * Math.max(v, 1) + 2 * (goal - v))), hold = false;
    // Then whatever is in the way.
    const stopAt = (d: number, why: string): void => { const q = stopping(d - late * 0.5, v, b, style.soft); if (q < a) { a = q; this.why = why; } if (d < 0.35 && v < 0.06) { hold = true; this.why = why; } };
    if (this.halt < Infinity) stopAt(this.halt - s, this.haltWhy); if (this.wall < Infinity) stopAt(this.wall - s, BLOCKED);
    const { lead } = traffic; if (lead) {
      const room = lead.s0 - s - NOSE, gap = traffic.stuckBehind ? 5.5 : style.gap;
      if (lead.v < 0.4) stopAt(room - gap, 'something stopped ahead');
      else { const want = gap + Math.max(0, v * style.headway + (v * (v - lead.v)) / (2 * Math.sqrt(style.accel * b))), q = style.accel * (1 - (want / Math.max(0.3, room)) ** 2); if (q < a) { a = Math.max(-1.4 * Math.max(b, 5 * mu), q); this.why = 'following'; } if (room < gap && v < 0.1) hold = true; } // the intelligent driver model
    }
    if (leg.stop) { const q = stopping(left - late * 0.5, v, b, style.soft); if (q < a) { a = q; this.why = 'pulling in'; } if (left < 0.6 && v < 0.05) { this.finish(); input.brake = feet.brake; return true; } }

    if (hold) feet.hold(); else feet.press(v, a, style.jerk + haste * 6, tuning.power, tuning.brakes, least, pull + 0.4, cab.slip, used);
    input.throttle = feet.throttle; input.brake = feet.brake; input.steer = hands.steer(path, cab, 1, mu, traffic.shift); input.indicator = this.lamps(leg, s, v); if (this.horn > 0) { this.horn -= DT; input.horn = this.horn > 4.7; }
    this.status = this.trouble > 3 || (this.trouble && this.why === BLOCKED) ? 'stuck' : hold && v < 0.3 ? 'waiting' : 'driving';
    if (!leg.stop && leg.more < 0 && left < 0.3) { this.part++; this.setOff(); } else this.patience(leg, s, v, a, hold); return true;
  }

  /** Notices when it is not getting anywhere, and does something about it. */
  private patience(leg: Leg, s: number, v: number, a: number, hold: boolean): void {
    const { hands, traffic, world: { cab }, why } = this, { lead } = traffic; this.free += v * DT; if (this.free > 15) { this.trouble = this.shuffles = this.wait = 0; this.plain = false; }
    // Somebody is standing just short of our stop and shows no sign of going: this is near enough.
    this.short = hold && leg.stop && traffic.stuckBehind && leg.end - s < 15 ? this.short + DT : 0; if (this.short > 12 * (1.6 - this.style.hurry)) { this.finish(); return; }
    this.jam = hold && traffic.cramped ? this.jam + DT : 0; if (this.jam > 2.5) { this.squeezeOut(leg, traffic.blocked + 3); return; }
    // Nose to nose with someone, at a place too narrow for us, or behind something that has stood there for a minute: somebody has to do something.
    const queued = why === 'something stopped ahead', nose = why === BLOCKED || why === 'someone coming the other way' || why === 'something in the way' || (queued && !!lead?.of && Math.cos(lead.of.heading - cab.heading) < 0.6); this.facing = hold && (nose || queued) ? this.facing + DT : 0;
    if (this.facing > (nose ? 7 + 5 * Math.min(4, this.trouble) : 60)) { this.facing = 0; if (Math.abs(shiftAt(traffic.shift, s)) > 0.8) this.tuckIn(leg); else if (why !== BLOCKED) this.squeezeOut(leg, s + 7); else if (!this.squeezeOut(leg, this.wall + 7) || this.trouble++) this.turnBack() || this.trouble++; return; }
    // Pushing and not moving: back off and try again, and after a few goes think of another way altogether.
    this.still = !hold && a > 0.15 && v < 0.25 ? this.still + DT : 0; if (this.still > 3) { this.still = this.free = 0; this.trouble++; if (this.trouble > 2) this.again(); this.backOff(); return; }
    if (this.ticks % 30 === 0 && (Math.abs(hands.lat) > 12 || (Math.abs(hands.err) > 2 && v < 3))) this.again();
  }

  /** Reads the road ahead: lights, junctions, traffic, people. */
  private look(leg: Leg, s: number, v: number, b: number): void {
    const { traffic, junctions, world, plan, style } = this, { path } = leg, next = junctions.next(s), dt = LOOK * DT; this.done = leg.on[Math.min(path.n - 1, Math.max(0, Math.round(s / STEP)))]; if (this.beyond && this.done > this.beyond) { this.beyond = 0; traffic.squeezing = false; }
    traffic.line = next?.line ?? Infinity; traffic.out = next?.out ?? Infinity; traffic.near = junctions.next(s, true)?.line ?? Infinity; traffic.green = !next || next.mark.signal < 0 ? -1 : next.green < 0 ? 0 : world.time - next.green;
    if (next && next.mark.signal >= 0 && !next.gone && next.line - s < 30) { const i = Math.min(path.n - 1, Math.round((next.line + NOSE) / STEP)); this.bar = { mark: next.mark, x: path.x[i], z: path.z[i], heading: path.h[i] }; } else this.bar = null;
    traffic.look(leg, s, v, plan.at(s), style.accel + junctions.haste(s), dt); const { lead } = traffic, full = lead && lead.v < 0.8 && !traffic.stuckBehind ? lead.s0 - style.gap - NOSE : Infinity;
    const r = junctions.rule(path, s, v, 30 + v * 1.5 + (v * v) / b, firmly(style, this.grip), plan, full, dt); this.halt = Math.min(r.stop, traffic.halt); this.haltWhy = traffic.halt < r.stop ? traffic.haltWhy : r.why;
    if (lead && lead.kind !== 'ped' && lead.v < 0.3 && v < 0.3 && traffic.green > 2.5 && !traffic.full && traffic.line + NOSE - lead.s1 < 5 && lead.s0 - s - NOSE < 9 && this.horn <= 0) this.horn = 5; // wakey wakey
  }

  /** Someone is standing where we meant to pull in: take the nearest free bit of kerb instead. */
  private nextBest(leg: Leg, left: number, v: number, b: number): boolean {
    const { stop, traffic, world: { map, cab } } = this, road = this.road as Survey; if (!stop || !traffic.taken(stop.x, stop.z, stop.heading, cab.y)) return false; const p = this.parts[this.part], s = Math.sin(stop.heading), c = Math.cos(stop.heading);
    for (const d of [-6, 6.5, -8, 8.5, -10.5, 11, -13, 14, -16]) {
      const x = stop.x + s * d, z = stop.z - c * d; if (left + d < (v * v) / (2 * b) + 7 || traffic.taken(x, z, stop.heading, cab.y)) continue; const r = roomAt(map, x - s * MID, cab.y, z + c * MID, stop.heading, ROOM); if (r.solid < 0.1 || r.left < -0.1 || r.left >= 0.6) continue; // clear, and still beside the kerb
      if (d > 0) { lengthen(road, d, stop.heading); p.to = road.line.n - 1; } else p.to = Math.max(p.from + 2, p.to + Math.round(d / STEP)); this.stop = { x, z, heading: stop.heading }; this.setOff(); return true;
    }
    return false;
  }

  private lamps(leg: Leg, s: number, v: number): -1 | 0 | 1 {
    const { traffic: { shift, passing } } = this, far = Math.max(28, v * 3.5); if (s < this.pullOut) return 1; if (passing && s < shift.s1 && Math.abs(shift.to) > 0.8) return shift.to > 0 ? 1 : -1;
    for (const g of this.junctions.gates) { if (g.mark.kind !== 'junction' || s > g.out - 4) continue; if (g.line - s < far) { const t = g.mark.link?.turn; if (t === 'left') return -1; if (t === 'right' || t === 'uturn') return 1; } break; }
    return leg.stop && leg.end - s < far ? -1 : 0;
  }
}

const BLOCKED = 'the road is blocked';
/** Ticks between looks at the traffic: fifteen a second is plenty. */
const LOOK = 4;
/** How far the cab goes on turning after a Savoy swing is let go, while the wheels unwind: the same 24 degrees in any weather. */
const LET_GO = 0.42;
/** Curvature beyond which a corner needs the Savoy lock, not the normal one. */
const LOCK = 0.272;
const ROOM = newRoom();
const HIT: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, edge: -1 };
/** Acceleration that brings the cab to rest `d` metres on. */
const stopping = (d: number, v: number, b: number, soft: number): number => { const u = stopSpeed(d, b, soft); return u > v + 2 ? 99 : (-v * b) / (u + b * soft) + 3 * (u - v); };

/** The exact line of a run of arcs, with a little more straight on at the end so there is always something to look at. */
function arcPath(from: Pose, y: number, dir: 1 | -1, arcs: readonly Arc[]): Path {
  const total = arcs.reduce((s, a) => s + a.length, 0), n = Math.ceil(total / STEP) + 6, l = newLine(n), h = new Float64Array(n), k = new Float64Array(n);
  let x = from.x - Math.sin(from.heading) * MID, z = from.z + Math.cos(from.heading) * MID, at = from.heading + (dir < 0 ? Math.PI : 0), s = 0;
  const bendAt = (d: number): number => { for (const a of arcs) { if (d < a.length) return a.bend * dir; d -= a.length; } return 0; };
  for (let i = 0; i < n; i++) { l.x[i] = x; l.z[i] = z; l.y[i] = y; h[i] = at; k[i] = bendAt(s); for (let q = 0; q < 5; q++) { const step = STEP / 5, b = bendAt(s + step / 2); at += (b * step) / 2; x += Math.sin(at) * step; z -= Math.cos(at) * step; at += (b * step) / 2; s += step; } }
  return { ...l, h, k, room: new Float64Array(n).fill(1) };
}
