import type { GroundHit, Ped, SignalColour, SimEvents, Surface, SystemHost, Vehicle } from '../../contracts';
import { Ranks } from './ranks';
import { createRng, type Rng } from '../rng';
import type { KerbCall, Streets } from './api';
import type { Car } from './car';
import { CAB_L, CAB_W, Driver, TURN_ROOM, type Scene } from './drive';
import { Fleet } from './fleet';
import { Grid } from './grid';
import { hoot } from './horns';
import { Kerb } from './kerb';
import { Knots } from './knots';
import { Path, boxGap } from './geom';
import { LEADING, PATIENCE } from './kinds';
import { Net, Seg, type CrossingInfo } from './net';
import { deckAt, deckCells, isRoad, sightRaster, type Skyline } from './raster';
import { Router } from './route';
import { Signals } from './signals';
import { Sirens } from './siren';
import { Wave } from './wave';

export type { KerbCall, Streets } from './api';
export { asStreets } from './api';

/** Each driver thinks once every this many ticks, in turn. Feet and hands move every tick. */
const THINK = 6;

class Traffic implements Streets, Scene {
  readonly net: Net; readonly signals: Signals; readonly router: Router; readonly sight: Skyline; readonly rng: Rng; readonly fleet: Fleet; readonly driver: Driver; readonly kerb: Kerb; readonly sirens: Sirens; readonly knots: Knots; readonly wave: Wave; readonly ranks: Ranks;
  readonly cars: Car[] = []; readonly grid = new Grid(); readonly roadPeds = new Grid(8, 64, 1024);
  peds: readonly Ped[] = []; tick = 0; searches = 0; cabStill = 0; cabWaits = false; cabAcross = false; cabAsks = 0; readonly cabTurn = { on: false, x: 0, z: 0 }; private turnLeft = 0; private asks = 0; private askX = NaN; private askZ = NaN; private quiet = 0; private lastX = NaN; private lastZ = NaN; private readonly touched: Seg[] = []; private readonly decks: Set<number>; private readonly hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 0, edge: -1 };

  constructor(readonly host: SystemHost) {
    this.rng = createRng(host.seed).fork('traffic'); this.decks = deckCells(host.map); this.net = new Net(host.map); this.signals = new Signals(host.map, this.net); this.router = new Router(host.map, this.net); this.sight = sightRaster(host.map);
    this.driver = new Driver(this); this.kerb = new Kerb(this, this.driver); this.kerb.invent(); this.fleet = new Fleet(this, this.driver, this.sight, this.kerb);
    this.sirens = new Sirens(this, this.fleet); this.knots = new Knots(this, this.driver); this.wave = new Wave(this, this.driver); this.ranks = new Ranks(this, this.fleet); this.reset();
  }
  get calls(): readonly KerbCall[] { return this.kerb.calls; }
  get vehicles(): readonly Vehicle[] { return this.cars; }

  reset(): void {
    for (let i = this.cars.length - 1; i >= 0; i--) if (!this.cars[i].script) { this.kerb.leave(this.cars[i]); this.cars.splice(i, 1); }
    this.signals.tick(this.host.time); this.ranks.reset(); this.fleet.fill(); this.ranks.tick(0);
  }

  goalFor(c: Car): number { return this.fleet.goalFor(c); }
  collect(c: Car): void { this.kerb.collect(c); }
  dropHalt(c: Car): void { this.kerb.leave(c); }

  horn(c: Car, why: SimEvents['horn']['why'], seconds: number): void {
    if (c.hornRest > 0 || this.quiet > 0) return; c.hornRest = why === 'anger' ? 7 : 4; this.quiet = 0.7;
    this.host.emit('horn', { vehicle: c.id, x: c.x, z: c.z, seconds, why });
  }

  step(dt: number, peds: readonly Ped[]): void {
    this.tick++; this.peds = peds; this.searches = 1;
    const { cars, driver, host } = this; this.cabStill = Math.abs(host.cab.speed) < 0.4 ? this.cabStill + dt : 0; this.quiet -= dt; if (this.tick % 15 === 0) { this.cabWaits = this.excused(); this.cabAcross = this.across(); this.cabAsks = this.wants(); }
    // A turn in the road, until it has been over for a moment. Whoever just leaves the cab across the road gets twenty seconds of it.
    this.turnLeft = host.cab.savoy ? 1.5 : this.cabAcross ? 1 : this.turnLeft - dt; const t = this.cabTurn; t.on = this.turnLeft > 0 && this.cabStill < 20; t.x = host.cab.x; t.z = host.cab.z;
    if (Math.hypot(host.cab.x - this.lastX, host.cab.z - this.lastZ) > 1.5 + Math.abs(host.cab.speed) * dt) this.landed(); this.lastX = host.cab.x; this.lastZ = host.cab.z;
    this.signals.tick(host.time); this.wave.tick(dt); driver.watchCab(); this.sight.warm(host.cab.x, host.cab.z, 300); if (this.tick & 1) this.net.solid.warm(host.cab.x + Math.sin(host.cab.heading) * 45, host.cab.z - Math.cos(host.cab.heading) * 45, 360);
    this.fleet.tick(dt, (c) => this.kerb.leave(c));
    this.sirens.tick(dt); this.ranks.tick(dt); if (host.cab.horn && this.tick % 30 === 0) this.hooted();
    this.index(); this.pedestrians(); if (this.tick & 1) this.register(); if (this.tick % 3 === 0) driver.tryBend();
    for (let i = 0; i < cars.length; i++) { const c = cars[i]; if ((this.tick + c.phase) % THINK === 0 || c.age === 0) { driver.think(c); this.kerb.plan(c); hoot(this, c); } }
    for (let i = 0; i < cars.length; i++) { const c = cars[i]; driver.act(c, dt); driver.shunt.footing(c, dt); this.mind(c, dt); if (c.two) driver.shunt.riders.settle(c); }
    if (this.tick % 30 === 7) this.knots.untie();
    this.index();
  }

  /** The cab has been put down somewhere else: nobody may be standing on that spot. */
  private landed(): void { const { cab } = this.host; for (let i = this.cars.length - 1; i >= 0; i--) { const c = this.cars[i]; if (!c.script && Math.abs(c.y - cab.y) < 3 && Math.hypot(c.x - cab.x, c.z - cab.z) < 14 && boxGap(cab.x, cab.z, cab.heading, CAB_L + 0.6, CAB_W + 0.4, c.x, c.z, c.heading, c.hl, c.hw) < 0) { this.kerb.leave(c); this.cars.splice(i, 1); } } }

  /** Would the player like to be let in? Standing for a while with no red light or queue to explain it, and not simply parked at the kerb. */
  private wants(): number {
    const { cab } = this.host; if (cab.doorsOpen > 0 || cab.gear === 'P') return 0; if (this.cabWaits || this.cabStill < 2.5 || this.cabStill > 40) return this.cabStill > 0 && this.cabAsks && this.cabStill <= 40 && !this.cabWaits ? this.cabAsks : 0;
    if (!cab.indicator) { const { graph } = this.net, near = graph.nearestEdge(cab.x, cab.z, { maxDist: 9, hintY: cab.y }); if (!near || graph.edges[near.edge].width / 2 - near.dist < 1.9) return 0; }
    if (Math.hypot(cab.x - this.askX, cab.z - this.askZ) > 1) { this.asks++; this.askX = cab.x; this.askZ = cab.z; } return this.asks;
  }

  /** Is the player at an angle to the road, slowly or not at all? Not at a junction, where that is only a turn. */
  private across(): boolean {
    const { cab } = this.host; if (Math.abs(cab.speed) > 3) return false; const { graph } = this.net, near = graph.nearestEdge(cab.x, cab.z, { maxDist: 7, hintY: cab.y }); if (!near) return false; const e = graph.edges[near.edge], at = near.t; if (e.length - at < 7 || at < 7) return false;
    const p = e.pts; let d = 0, i = 3; for (; i + 3 < p.length; i += 3) { d += Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1]); if (d >= at) break; } const h = Math.atan2(p[i] - p[i - 3], p[i - 1] - p[i + 2]); return Math.abs(Math.cos(cab.heading - h)) < 0.9;
  }

  /** Is the player stopped for a reason everyone can see? */
  private excused(): boolean {
    const { cab } = this.host; if (this.cabStill < 0.5) return false; const sx = Math.sin(cab.heading), sz = -Math.cos(cab.heading), near = this.net.graph.nearestEdge(cab.x, cab.z, { maxDist: 9, hintY: cab.y }); if (!near) return false;
    for (const o of this.cars) { const dx = o.x - cab.x, dz = o.z - cab.z, on = dx * sx + dz * sz; if (on > 0 && on < o.hl + 9 && Math.abs(-dx * sz + dz * sx) < 1.7 && !o.halt?.stopped && Math.cos(o.heading - cab.heading) > 0.5) return true; }
    for (const id of this.net.graph.edges[near.edge].lanes) {
      const s = this.net.lane(id), at = s.path.project(cab.x, cab.z, s.len / 2, s.len, s.len), i = s.path.seg(at); if (s.path.dx[i] * sx + s.path.dz[i] * sz < 0.6 || Math.abs(s.path.lateral(cab.x, cab.z, at, i)) > s.half || s.len - at > 16) continue;
      for (const k of s.lane!.links) if (k.signal >= 0 && this.signals.link(k) !== 2) return true;
      for (const c of s.cuts) if (c.s > at && c.s < at + 14 && c.crossing.walkers.some((w) => w.on)) return true;
    }
    return false;
  }

  /** The player leans on the horn: people in front get a move on, or take it personally. */
  private hooted(): void {
    const { cab } = this.host, sx = Math.sin(cab.heading), sz = -Math.cos(cab.heading);
    for (const c of this.cars) {
      const dx = c.x - cab.x, dz = c.z - cab.z, on = dx * sx + dz * sz; if (on < 0 || on > 26 || Math.abs(-dx * sz + dz * sx) > 3.2) continue;
      if (c.halt?.kind === 'delivery') c.halt.stay = Math.min(c.halt.stay, 5); if (c.ponder > 0) c.ponder = Math.min(c.ponder, 0.3);
      if (c.temper.courtesy > 0.55 && Math.cos(c.heading - cab.heading) > 0.6) c.shy2 = Math.max(c.shy2, 2); if (c.temper.cheek > 0.5 && this.rng.chance(0.12)) this.horn(c, 'anger', 0.7);
    }
  }

  private index(): void { const { grid, cars, host } = this; grid.begin(host.cab.x, host.cab.z); for (let i = 0; i < cars.length; i++) grid.add(i, cars[i].x, cars[i].z); }

  private readonly inRoad = new Uint8Array(1024); private readonly inRoadId = new Int32Array(1024);
  /** Picks out the people who are in the road. What is under someone's feet is looked up a few times a second, not every tick. */
  private pedestrians(): void {
    const { roadPeds, peds, host } = this; roadPeds.begin(host.cab.x, host.cab.z);
    for (let i = 0; i < peds.length && i < 1024; i++) {
      const p = peds[i]; if (this.inRoadId[i] !== p.id || (this.tick + i) % 6 === 0) { this.inRoadId[i] = p.id; this.inRoad[i] = (!host.map.arrived || host.map.arrived.here(p.x, p.z, 1)) /* or they wait at the other end of town, and no car is there either */ && isRoad(this.decks.has(deckAt(p.x, p.z)) ? host.map.ground(p.x, p.z, p.y, this.hit).surface : host.map.surface(p.x, p.z)) ? 1 : 0; }
      if (this.inRoad[i]) roadPeds.add(i, p.x, p.z);
    }
  }

  /** Tells every link who is on it or coming. Every other tick: nobody gets further than a hand's breadth in between. */
  private register(): void {
    for (const s of this.touched) { s.users.fill(null, 0, s.busy); s.busy = 0; } this.touched.length = 0;
    for (const c of this.cars) {
      if (c.tail) { if (!c.tail.busy) this.touched.push(c.tail); c.tail.enter(c, c.tailAt + c.s + c.nose); }
      let d = -c.s - c.nose; for (const p of c.plan) { if (d > 60) break; if (p.link) { if (!p.busy) this.touched.push(p); p.enter(c, -d); } d += p.len; }
    }
  }

  /** Clocks that run whatever the driver is doing, and the few things that depend on how long they have run. */
  private mind(c: Car, dt: number): void {
    const v = Math.abs(c.speed); c.age += dt;
    if (c.halt) this.kerb.stand(c, dt);
    c.rest = Math.max(0, c.rest - dt); c.trip = Math.max(0, c.trip - dt); c.hornRest = Math.max(0, c.hornRest - dt); c.dodgeFor = Math.max(0, c.dodgeFor - dt);
    c.bully = Math.max(0, c.bully - dt); c.ponder = Math.max(0, c.ponder - dt); c.slowFor = Math.max(0, c.slowFor - dt); c.urged = Math.max(0, c.urged - dt); c.chased = Math.max(0, c.chased - dt); c.favourFor = Math.max(0, c.favourFor - dt); c.snag = Math.abs(c.lat - c.aim) < 0.6 ? 0 : Math.max(0, c.snag - dt * 0.15); c.edging = Math.max(0, c.edging - dt);
    if (c.waves && (c.wavesFor -= dt) < -20) { c.waves = 0; c.wavesFor = 0; }
    if (c.astray > 0) c.astray = Math.abs(c.lat - c.aim) < 0.5 ? 0 : c.astray - dt;
    if (c.shock > 0 && !c.sliding) { if (c.temperUp > 0.3 && c.shock < 1.2) { this.horn(c, 'anger', 0.6 + c.temperUp * 0.6); c.temperUp = 0; } c.shock -= dt; }

    c.wait = v < 0.2 ? c.wait + dt : 0; c.held = v > 2 ? 0 : c.why === 'person' || c.why === 'crossing' ? c.held + dt : c.held; c.shoved += dt; if (v > 3) c.hoots = 0;
    c.plead = c.why === 'give way' && v < 1.5 ? c.plead + dt : v > 3 ? 0 : c.plead;
    c.stuck = v < 0.2 && c.why !== 'red' && c.why !== 'amber' && c.why !== 'halt' ? c.stuck + dt : 0;

    // Up against someone's flank, or nose to nose, with neither moving, is being stuck even if nobody has touched.
    const o = c.lead; if (c.wait > 1 && o && o !== this.host.cab && !c.back && Math.abs(o.speed) < 0.1 && c.why !== 'red' && (c.leadGap < 0.45 ? c.leadCos < 0.5 : c.wait > 3 && c.leadGap < 2.4 && (c.leadCos < -0.3 || (c.leadCos < 0.5 && (o as Car).lead === c)))) { c.jam += dt * 0.5; c.blockedBy = (o as Car).id; }
    // The player is turning in the road, or stands across it: whoever is too near backs out of the way at once.
    const cab = this.host.cab, dx = cab.x - c.x, dz = cab.z - c.z, sx = Math.sin(c.heading), sz = -Math.cos(c.heading), on = dx * sx + dz * sz, side = Math.abs(dz * sx - dx * sz), beat = (this.tick + c.phase * 11) % 30 === 0, idle = v < 0.4 && c.back <= 0 && c.why !== 'halt' && !c.two && Math.abs(cab.y - c.y) < 3;
    const close = Math.hypot(dx - sx * c.hl, dz - sz * c.hl), toward = Math.cos(cab.heading - c.heading);
    if (this.cabTurn.on && beat && idle && c.wait > 0.6 && on > c.hl && close < TURN_ROOM - 1 && side < 5) this.driver.giveRoom(c, TURN_ROOM + 0.5 - close);
    // Nose to nose with the player, on whoever's side of the road: three seconds of that, whatever either has been trying meanwhile, and the car backs away.
    c.nosed = toward < -0.5 && on > 0 && on < c.hl + CAB_L + 4.2 && side < 1.7 && v < 1.5 && Math.abs(cab.speed) < 1.5 && !this.cabWaits ? c.nosed + dt : Math.max(0, c.nosed - dt); if (c.nosed > 3 && beat && idle && this.driver.giveRoom(c, 7 - (on - c.hl - CAB_L))) c.nosed = 0;
    // Or in some other tangle with them.
    if (o === cab && c.wait > 3 && c.leadGap < 2.4 && c.leadCos < 0.7 && c.why !== 'halt' && c.back <= 0 && (this.tick + c.phase * 11) % 60 === 0) this.driver.giveRoom(c, 4);
    // Their reversing lights come on and I am right on their bumper: back a bit, as anybody would.
    else if (o === this.host.cab && this.host.cab.gear === 'R' && c.wait > 0.8 && c.leadGap < 3 && c.leadCos > 0.7 && c.why !== 'halt' && c.back <= 0 && (this.tick + c.phase * 11) % 30 === 0) this.driver.giveRoom(c, 4);
    if (c.room > 0) this.driver.leaveRoom(c, dt);
    // Corner to corner for a quarter of a minute: mirrors in, breathe in, and through.
    c.slim = Math.max(0, c.slim - dt); if (c.stuck > 14 && c.slim <= 0 && !c.two && (this.tick + c.phase * 7) % 60 === 0) { const q = (o && o !== this.host.cab ? o : this.cars.find((k) => k.id === c.blockedBy)) as Car | undefined; if (q && !q.two && Math.abs(q.speed) < 1.6 && (q.wait > 8 || c.stuck > 22) && Math.hypot(q.x - c.x, q.z - c.z) < c.hl + q.hl + 2 && Math.cos(q.heading - c.heading) < 0.94) c.slim = q.slim = 9; }
    // A street parked so full that there is one way through, somebody in it from either end, and a queue behind both: no backing out of that. In life they
    // would be at it for half an hour. Here, after half a minute, they get past each other with nothing to spare, and nobody is stuck till morning.
    if (c.truce.size && (this.tick + c.phase) % 30 === 0) for (const id of c.truce) { const q = this.cars.find((k) => k.id === id); const far = q ? Math.hypot(q.x - c.x, q.z - c.z) : Infinity; if (!q || far > 70 || (far > c.hl + q.hl + 0.5 && (q.x - c.x) * Math.sin(c.heading) - (q.z - c.z) * Math.cos(c.heading) < 0)) c.truce.delete(id); else if (far < 16) { c.slow = 2.2; c.slowFor = 0.7; } }
    if (o && o !== this.host.cab && !c.two && !(o as Car).two && c.leadGap < 5 && c.leadCos < -0.5 && ((o as Car).lead === c || (o as Car).back > 0)) c.facing += dt; else c.facing = Math.max(0, c.facing - (v > 2 ? 1 : 0.15) * dt);
    if (Math.hypot(c.x - c.ax, c.z - c.az) > 3) { c.ax = c.x; c.az = c.z; c.stall = 0; } else c.stall += dt;
    if (c.facing > 12 && o && o !== this.host.cab && Math.abs(o.speed) < 1.5 && (this.tick + c.phase) % 15 === 0) {
      // With a queue behind each of them it would be the same again for the next two, and so on till midnight: then both queues go past each other, at a crawl.
      const mine = this.line(c), theirs = this.line(o as Car); if (mine.length > 2 && theirs.length > 2) { for (const p of mine) for (const q of theirs) this.truce(p, q); for (const p of [...mine, ...theirs]) { p.slow = 2.4; p.slowFor = 7; } }
      else if (c.facing > 26) this.truce(c, o as Car);
    }
    // The same for two who are in each other's way at a junction, with half of London round them: nobody has got anywhere for a minute, so it is not the lights.
    if (c.stall > 60 && !c.two && (this.tick + c.phase * 5) % 60 === 0) { const q = this.cars.find((k) => k.id === c.blockedBy) ?? (o && o !== this.host.cab && c.leadGap < 3 && c.leadCos < 0.7 ? o as Car : undefined); if (q && !q.two && q.stall > 45 && !q.halt?.stopped && !c.halt?.stopped && Math.cos(q.heading - c.heading) < 0.8) this.truce(c, q); }
    // One the game sent somewhere has got there: hazard lights on, so that everybody knows to go round it.
    if (c.script?.lead !== undefined && c.script.done && c.wait > 2.5 && !c.halt && c.plan[0].lane) c.halt = { seg: c.plan[0], s: c.s + c.nose, stay: Infinity, kind: 'delivery', ref: 0, stopped: true };
    if (c.script && c.why === 'end' && c.wait > 2.5 && !c.halt && c.plan.length === 1 && c.plan[0].len - c.s - c.nose < 3) c.halt = { seg: c.plan[0], s: c.s + c.nose, stay: Infinity, kind: 'delivery', ref: 0, stopped: true };
    if (c.plan[0].id < 0 && !c.script && !c.retreat && c.wait > 3) this.driver.ashore(c);
    // Reversing out of a dead end, and for most of a minute somebody or something has been behind: forward again, and another go at turning round.
    if (c.retreat && c.stall > 40) { c.stall = 0; this.driver.ashore(c); }
    if (c.jam > 1.2) this.driver.unjam(c);
    if (v > 7.5 / 60 && Math.abs(c.lat) > 7.5 && c.plan[0].lane && !c.sliding && c.astray <= 0) this.driver.shunt.lost(c);
    // The end of the road: let the passenger out if there is one, then go back the way it came.
    if (c.why === 'end' && c.wait > 3 && !c.halt && !c.script && (c.plan.length === 1 || (c.plan.length === 2 && c.plan[0].link)) && c.plan[c.plan.length - 1].lane && !c.plan[c.plan.length - 1].lane!.links.some((k) => k.turn !== 'uturn' && (c.priv ? k.cab : k.car))) { if (c.occupied && c.kind !== 'bus') { c.occupied = false; this.kerb.letOut(c); } else if (!this.driver.turnRound(c)) this.driver.retreat(c); }
  }

  /** This one and whoever is queueing behind it in the same street. */
  private line(c: Car): Car[] {
    const sx = Math.sin(c.heading), sz = -Math.cos(c.heading), out = this.cars.filter((k) => { const dx = k.x - c.x, dz = k.z - c.z, on = dx * sx + dz * sz; return k !== c && k.edge === c.edge && on < 0 && on > -60 && Math.abs(dz * sx - dx * sz) < 2.5 && Math.cos(k.heading - c.heading) > 0.8 && k.speed < 2.5 && !k.halt?.stopped; });
    out.push(c); return out;
  }
  /** From now until they are past each other neither is in the other's way. */
  private truce(a: Car, b: Car): void { for (const [p, q] of [[a, b], [b, a]]) { p.truce.add(q.id); p.facing = p.back = p.jam = p.ponder = p.shuffle = 0; p.bully = 9; p.pass = null; if (p.retreat) this.driver.ashore(p); } }

  signal(g: number, p: number): SignalColour { return this.signals.phase(g, p); }
  pedSignal(id: number): 'stop' | 'walk' | 'clear' { const c = this.net.crossings[id]; return c ? this.signals.walk(c) : 'walk'; }
  vehiclesNear(x: number, z: number, r: number, out: Int32Array): number { return this.grid.near(x, z, r, out); }

  clearToCross(c: CrossingInfo, dir: 1 | -1, speed: number, nerve: number, here = 0, upTo = 1): boolean {
    const spare = 2.2 - 1.9 * nerve, cab = this.host.cab, mx = (c.ax + c.bx) / 2, mz = (c.az + c.bz) / 2, walk = Math.max(0.6, speed);
    // A driver who has been held up by people for a while gets to go before the next lot step out, unless it is their crossing. Somebody already
    // out in the middle is not the next lot: they are who the driver is waiting for, and if they waited too, neither would ever move.
    if (c.kind !== 'zebra' && here === 0) { // at lights this is only asked against the red man
      for (const k of c.cuts) for (const o of this.cars) { if (o.held < 3 || o.why === 'red' || o.why === 'keep clear' || (o.lead && o.leadGap < 2.5 && o.leadV < 0.5) || Math.abs(o.x - mx) > 22 || Math.abs(o.z - mz) > 22) continue; let d = -o.s - o.nose; for (const p of o.plan) { if (d > 9) break; if (p === k.seg && d + k.s > -0.5 && d + k.s < 9) return false; d += p.len; } }
      if (this.cabStill > 3 && !this.cabWaits && !cab.doorsOpen && Math.hypot(cab.x - mx, cab.z - mz) < 14) { const fx = Math.sin(cab.heading), fz = -Math.cos(cab.heading), ex = c.bx - c.ax, ez = c.bz - c.az, den = fx * ez - fz * ex; if (Math.abs(den) > 0.4 * c.length) { const wx = c.ax - cab.x, wz = c.az - cab.z, at = (wx * ez - wz * ex) / den, u = (wx * fz - wz * fx) / den; if (at > 2 && at < 9 && u > -0.05 && u < 1.05) return false; } }
    }
    const meets = (at: number, u: number, v: number, brakes: boolean): boolean => { // `at` metres away from the line it crosses at `u`
      const from = (dir === 1 ? u : 1 - u) - here; if (from < -0.02 || from > upTo - here + 0.02) return false; const tIn = Math.max(0, (from * c.length - 1.3) / walk), tOut = (from * c.length + 1.3) / walk, t = at / Math.max(v, 1.5);
      if (brakes && (v * v) / (2 * Math.max(0.5, at - 3)) < 1.8) return false; // zebra, and they can stop
      return t > tIn - spare && t < tOut + spare;
    };
    for (const k of c.cuts) for (const o of this.cars) {
      const v = o.speed; if (v < 0.4 && o.acc < 0.3) continue; let d = -o.s - o.nose; if (Math.hypot(o.x - mx, o.z - mz) > 15 + 9 * Math.max(v, 3)) continue;
      for (const p of o.plan) { if (p === k.seg) { const at = d + k.s; if (at > -o.length && meets(Math.max(0, at), k.u, v, c.kind === 'zebra')) return false; } d += p.len; }
    }
    const v = Math.hypot(cab.vx, cab.vz); if (v > 0.6) {
      const ux = cab.vx / v, uz = cab.vz / v, ex = c.bx - c.ax, ez = c.bz - c.az, den = ux * ez - uz * ex;
      if (Math.abs(den) > 0.05 * c.length) { const wx = c.ax - cab.x, wz = c.az - cab.z, at = (wx * ez - wz * ex) / den, u = (wx * uz - wz * ux) / den; if (at > -2.5 && u > -0.15 && u < 1.15 && meets(Math.max(0, at - 2.4), Math.min(1, Math.max(0, u)), v, false)) return false; }
    }
    return true;
  }

  /** A vehicle for the game: it drives its line by the rules of the road, or stands where it was put. */
  spawn(v: Parameters<Streets['spawn']>[0]): number {
    const lead = !!(v.lead || v.waits), c = this.fleet.make(v.kind, lead ? LEADING : undefined); c.script = { pace: v.pace ?? 8, done: false, ...(lead ? { lead: PATIENCE } : {}) }; c.occupied = !v.vacant; c.trip = Infinity; if (v.label) c.label = v.label;
    const line = lead && v.kind === 'bus' && v.route ? this.kerb.runs(v.label ?? '', v, v.route) : null, way = line?.way ?? (v.route && v.route.length >= 6 ? this.trace(v.route) : []); if (line) { c.busRoute = line.line; c.busStop = 0; }
    if (line) {
      // Its own street may well begin next to the player: as far down it as a bus can be read from.
      const { cab } = this.host, at = { x: 0, y: 0, z: 0, h: 0, i: 0 }; let put: { k: number; seg: Seg; s: number } | null = null;
      for (let k = 0; k < Math.min(8, way.length) && !put; k++) { const l = this.net.lanesOf(way[k])[0]; if (!l) continue; const p = this.net.lane(l.id); for (let s = Math.max(c.length + 2, k ? 0 : p.path.project(v.x, v.z, p.len / 2, p.len, p.len)); s < p.len - 4 && !put; s += 4) { p.path.at(s, at); if (Math.hypot(at.x - cab.x, at.z - cab.z) > 40) put = { k, seg: p, s }; } }
      if (put) { c.way = way.slice(put.k); c.route = [put.seg.id]; c.place(put.seg, put.s, 0, 0); c.end = { x: v.route![v.route!.length - 3], z: v.route![v.route!.length - 1] }; }
    }
    if (c.way) { /* it stands on its route already */ } else if (way.length) {
      let best = Infinity, seg = this.net.lane(this.net.lanesOf(way[0])[0].id), s = 0;
      for (const l of this.net.lanesOf(way[0])) { const p = this.net.lane(l.id), at = p.path.project(v.x, v.z, p.len / 2, p.len, p.len), d = Math.abs(p.path.lateral(v.x, v.z, at)); if (d < best) { best = d; seg = p; s = at; } }
      c.way = way; c.route = [seg.id]; c.place(seg, s, seg.path.lateral(v.x, v.z, s), 0); c.end = { x: v.route![v.route!.length - 3], z: v.route![v.route!.length - 1] };
    } else {
      const f = [Math.sin(v.heading), -Math.cos(v.heading)], y = this.host.map.ground(v.x, v.z, this.host.cab.y).y, line = v.route && v.route.length >= 6 ? v.route : [v.x - f[0] * 8, y, v.z - f[1] * 8, v.x + f[0] * 12, y, v.z + f[1] * 12];
      const path = new Path(line), seg = new Seg(-1, path, null, null, -1, 1); seg.leftRoom = seg.rightRoom = 2.5; c.script.done = !(v.route && v.route.length >= 6);
      c.place(seg, c.script.done ? 8 + c.body.axle : 0.1, 0, 0); c.heading = v.heading; c.settle();
    }
    // Whoever is on that spot makes way for it.
    if (v.lead) for (let i = this.cars.length - 1; i >= 0; i--) { const o = this.cars[i]; if (!o.script && Math.abs(o.y - c.y) < 3 && Math.hypot(o.x - c.x, o.z - c.z) < 16 && boxGap(c.x, c.z, c.heading, c.hl + 0.8, c.hw + 0.1, o.x, o.z, o.heading, o.hl, o.hw) < 0) { this.kerb.leave(o); this.cars.splice(i, 1); } }
    this.cars.push(c); return c.id;
  }

  /** Sends one of the game's vehicles on from where it stands. False if the new line does not start there. */
  send(id: number, route: Float32Array): boolean {
    const c = this.cars.find((k) => k.id === id), lane = c?.plan[0].lane; if (!c?.script || !lane) return false;
    const way = this.trace(route), here = this.net.dirId(lane); if (!way.length) return false;
    if (way[0] !== here) { const on = this.hops(here, way[0]); if (!on) return false; way.unshift(here, ...on.slice(0, -1)); }
    this.kerb.leave(c); c.way = way; c.route = [lane.id]; c.leg = 0; c.plan.length = 1; c.pass = null; c.want = null; c.wait = c.stall = 0; c.script.done = false; if (c.script.lead !== undefined) c.script.lead = PATIENCE; c.end = { x: route[route.length - 3], z: route[route.length - 1] }; return true;
  }

  routeOf(id: number): Float32Array | null {
    const c = this.cars.find((k) => k.id === id), here = c?.plan[0].lane; if (!c?.way) return null; const at = here ? c.way.indexOf(this.net.dirId(here)) : 0, out: number[] = [];
    for (const d of c.way.slice(Math.max(0, at))) { const p = this.net.edgeOf(d).pts, n = p.length; for (let i = 0; i < n; i += 3) { const k = d & 1 ? n - 3 - i : i; out.push(p[k], p[k + 1], p[k + 2]); } } return Float32Array.from(out);
  }

  /** The directed edges a drawn line runs along, or none if it does not follow the lanes. */
  private trace(p: ArrayLike<number>): number[] {
    const { net } = this, way: number[] = []; let run = 0, ux = 0, uz = 0;
    const look = (x: number, z: number, y: number, last = false): void => {
      const e = net.graph.nearestEdge(x, z, { maxDist: 12, hintY: y }); if (!e) return; let best = 1.6, d = -1;
      for (const id of net.graph.edges[e.edge].lanes) { const s = net.lane(id), at = s.path.project(x, z, s.len / 2, s.len, s.len), k = s.path.seg(at), off = Math.abs(s.path.lateral(x, z, at, k)); if ((last || (at > 0.5 && at < s.len - 0.5)) && off < best && ux * s.path.dx[k] + uz * s.path.dz[k] > 0.6) { best = off; d = net.dirId(s.lane!); } }
      if (d >= 0 && way[way.length - 1] !== d) way.push(d);
    };
    for (let i = 3; i < p.length; i += 3) {
      const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], l = Math.hypot(dx, dz); if (l < 0.01) continue; ux = dx / l; uz = dz / l; if ((run += l) < 4) continue; run = 0; look((p[i] + p[i - 3]) / 2, (p[i + 2] + p[i - 1]) / 2, p[i - 2]);
    }
    // The last few metres are often on a street of their own.
    const n = p.length; look(p[n - 3] - 0.3 * ux, p[n - 1] - 0.3 * uz, p[n - 2], true);
    // Short pieces of a junction are easily missed, or taken for their neighbour: fill the gaps, leave out what does not belong.
    const out = way.slice(0, 1); for (let i = 1; i < way.length; i++) { const on = this.hops(out[out.length - 1], way[i]); if (on) out.push(...on); }
    return out.length && out[out.length - 1] === way[way.length - 1] ? out : [];
  }
  /** The directed edges after `a` that lead to `b`, no more than five of them, or null. */
  private hops(a: number, b: number): number[] | null {
    const { net } = this, from = new Map<number, number>([[a, -1]]); let edge = [a];
    for (let n = 0; n < 5 && edge.length; n++) {
      const next: number[] = [];
      for (const d of edge) for (let k = net.hopAt[d]; k < net.hopAt[d + 1]; k++) { const t = net.hopTo[k]; if (from.has(t)) continue; from.set(t, d); next.push(t); if (t === b) { const way = [b]; for (let q = d; q !== a; q = from.get(q)!) way.unshift(q); return way; } }
      edge = next;
    } return null;
  }
  remove(id: number): void { const i = this.cars.findIndex((c) => c.id === id); if (i >= 0) { this.kerb.leave(this.cars[i]); this.cars.splice(i, 1); } }
  knock(id: number, jx: number, jz: number, px: number, pz: number): void { const c = this.cars.find((k) => k.id === id); if (c) { if (c.halt) this.kerb.leave(c); this.driver.shunt.knock(c, jx, jz, px, pz); } }
  mass(id: number): number { return this.cars.find((c) => c.id === id)?.body.mass ?? 0; }
}

export const createTraffic = (host: SystemHost): Streets => new Traffic(host);
