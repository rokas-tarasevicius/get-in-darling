import type { RoadClass, VehicleKind } from '../../contracts';
import { Car } from './car';
import { roadDemand, type Area } from './demand';
import { boxGap, inBox } from './geom';
import type { Driver, Scene } from './drive';
import type { Kerb } from './kerb';
import { temperFor, type Temper } from './kinds';
import type { Skyline } from './raster';
import { backStreet, styleOf } from './route';
import { hash01, weighted } from './rng';

/** How much of the traffic each class of road carries, per lane. */
const FLOW: Record<RoadClass, number> = { motorway: 1.3, trunk: 1.2, primary: 1.05, secondary: 0.95, tertiary: 0.7, unclassified: 0.42, residential: 0.28, living_street: 0.03, service: 0.01, pedestrian: 0 };
/** Parts of town where the back streets are where it happens, and how much more so after dark. */
const NIGHTLIFE = new Set<Area>(['soho', 'theatreland', 'east']);
/** Share of the real traffic that is out. All of it makes a story shift two minutes longer, and it is the queues that grow, not what there is to see. */ const ENOUGH = 0.82;
/** Nothing appears or vanishes in the player's sight nearer than this. */ const SIGHT = 235;
/** Vehicles live within `NEAR` metres of a point a little ahead of the cab, and are let go beyond `FAR`. */ const NEAR = 285, FAR = 330;
const KINDS: VehicleKind[] = ['car', 'suv', 'van', 'luton', 'lorry', 'bus', 'cab', 'cycle', 'ebike', 'moped', 'police', 'ambulance', 'fire', 'bin-lorry'];

/** Keeps the streets round the cab as busy as they should be, and swaps vehicles in and out where nobody is looking. */
export class Fleet {
  /** Centre of the live area. */ cx = 0; cz = 0;
  /** Directed edges in the live area and how likely each is to have traffic on it. */ private roads: number[] = []; private weight: number[] = [];
  /** Bus lines through the live area: line, and where along it, and how many different ones. */ private buses: [number, number][] = []; private routes = 0;
  /** Directed edges further out that people are heading for. */ private gates: number[] = []; private gateWeight: number[] = [];
  private readonly mx: Float32Array; private readonly mz: Float32Array;
  private rx = Infinity; private rz = Infinity; private nextId = 1; private sinceDemand = 99; private sweep = 0;
  /** Vehicles wanted now, and how many of each kind. */ target = 0; private want = new Float64Array(KINDS.length); private have = new Float64Array(KINDS.length);
  area: Area = 'west-end';

  constructor(private readonly sc: Scene, private readonly driver: Driver, private readonly sight: Skyline, private readonly kerb: Kerb) {
    const e = sc.net.graph.edges; this.mx = new Float32Array(e.length); this.mz = new Float32Array(e.length);
    e.forEach((k, i) => { const p = k.line ?? k.pts, m = Math.floor(p.length / 6) * 3; this.mx[i] = p[m]; this.mz[i] = p[m + 2]; });
  }

  id(): number { return this.nextId++; }

  /** Can the player see this spot well enough to notice something popping up? */
  seen(x: number, z: number, y: number): boolean {
    const c = this.sc.host.cab, d = Math.hypot(x - c.x, z - c.z); if (d > SIGHT) return false; if (d < 45) return true;
    return !this.sight.blocked(c.x, c.z, x, z, c.y + 1.7, y + 1.4);
  }

  /** Looks up which streets are in play. Cheap enough to do whenever the cab has moved on a bit. */
  private survey(): void {
    const { net, host } = this.sc, c = host.cab; this.cx = c.x + Math.sin(c.heading) * 45; this.cz = c.z - Math.cos(c.heading) * 45;
    if (Math.hypot(this.cx - this.rx, this.cz - this.rz) < 40) return;
    const m = host.clock.minutes, late = m > 1200 || m < 240; this.rx = this.cx; this.rz = this.cz; this.roads = []; this.weight = []; this.gates = []; this.gateWeight = []; this.buses = [];
    for (let i = 0; i < this.mx.length; i++) {
      const d = Math.hypot(this.mx[i] - this.cx, this.mz[i] - this.cz); if (d > 720) continue;
      if (host.streetRules?.closed.has(i)) continue; const e = net.graph.edges[i], lively = NIGHTLIFE.has(net.areaOf(e)) ? (late ? 2.4 : 1.5) : 1, flow = FLOW[e.cls] * (backStreet(e.cls) ? lively : 1); if (!flow || (e.tunnel && e.cls === 'service')) continue;
      for (const dir of [0, 1]) {
        const id = i * 2 + dir, luck = this.sway(i, dir); if (!net.allows(id, true) || (dir ? e.lanesBack : e.lanesFwd) < 1 || (dir && e.oneway)) continue;
        if (d < NEAR + e.length / 2) { this.roads.push(id); this.weight.push(flow * luck * (dir ? e.lanesBack : e.lanesFwd) * Math.max(1, e.length - 12)); for (const b of this.kerb.served.get(id) ?? []) if (this.kerb.running(this.kerb.lines[b[0]], m)) this.buses.push(b); }
        if (d > 200 && !net.deadEnd(id, true)) { this.gates.push(id); this.gateWeight.push(flow * flow * Math.min(1, d / 420)); }
      }
    }
    this.routes = new Set(this.buses.map((b) => b[0])).size; const near = net.graph.nearestEdge(c.x, c.z, { hintY: c.y }); if (near) this.area = net.areaOf(net.graph.edges[near.edge]);
  }

  /** Most of the traffic near the player goes the other way or across: just as much of it to see, and much less of it to sit behind. */
  private sway(edge: number, back: number): number {
    const { cab } = this.sc.host, road = this.sc.net.graph.edges[edge], p = road.line ?? road.pts, m = Math.max(3, Math.floor(p.length / 6) * 3), dx = p[m] - p[m - 3], dz = p[m + 2] - p[m - 1], l = Math.hypot(dx, dz) || 1, fx = Math.sin(cab.heading), fz = -Math.cos(cab.heading), same = ((dx * fx + dz * fz) / l) * (back ? -1 : 1);
    const ex = this.mx[edge] - cab.x, ez = this.mz[edge] - cab.z, on = ex * fx + ez * fz, off = Math.abs(-ex * fz + ez * fx); if (on < -40 || off > 45 + on * 0.15) return 1; return same > 0.6 ? 0.2 : same < -0.6 ? 1.6 : 1.1;
  }

  /** Somewhere to go: a road further out, for preference one that takes them past the player. */
  goalFor(c: Car): number {
    const { rng, net } = this.sc; let best = -1, score = -Infinity;
    // Cabs, vans and people who live here have business round the corner; everyone else is passing through.
    const near = rng.chance(c.kind === 'cab' ? 0.4 : c.kind === 'van' || c.two ? 0.35 : 0.15);
    for (let i = 0; i < 4; i++) {
      const k = weighted(rng, near ? this.weight : this.gateWeight); if (k < 0) break;
      const g = near ? this.roads[k] : this.gates[k]; if (near && net.deadEnd(g, c.priv)) continue; if (!net.allows(g, c.priv)) continue;
      const e = g >> 1, gx = this.mx[e] - c.x, gz = this.mz[e] - c.z, l = Math.hypot(gx, gz) || 1, px = this.cx - c.x, pz = this.cz - c.z, on = Math.max(0, Math.min(1, (px * gx + pz * gz) / (l * l)));
      const miss = Math.hypot(px - gx * on, pz - gz * on), turn = (gx * Math.sin(c.heading) - gz * Math.cos(c.heading)) / l, s = turn * 0.8 - miss / 160 - this.along(c, gx / l, gz / l) + rng() * 0.8;
      if (s > score) { score = s; best = g; }
    }
    return best;
  }

  /** Would going that way put it on the road in front of the player, with nothing for the player to do but follow? There is as much to see in traffic that crosses, or comes the other way. */
  private along(c: Car, gx: number, gz: number): number { const { cab } = this.sc.host, sx = Math.sin(cab.heading), sz = -Math.cos(cab.heading), on = (c.x - cab.x) * sx + (c.z - cab.z) * sz; return on > -10 ? 1.4 * Math.max(0, gx * sx + gz * sz) : 0; }

  private demand(): void {
    const { host } = this.sc, d = roadDemand(host.clock, host.weather, this.area); let sum = 0; for (const k of KINDS) sum += d.mix[k];
    // Whitehall is a wall of buses. A square in Bloomsbury sees one now and then.
    const buses = d.mix.bus * Math.max(0.55, Math.min(1.5, 0.55 + this.routes / 24)); sum += buses - d.mix.bus;
    this.target = Math.round(Math.min(160, ENOUGH * d.count * host.density.traffic * (host.streetRules?.flow ?? 1))); KINDS.forEach((k, i) => (this.want[i] = host.streetRules?.offDuty?.has(k) ? 0 : ((k === 'bus' ? buses : d.mix[k]) / sum) * this.target));
  }

  /** The kind there are too few of. */
  private kind(): VehicleKind {
    this.have.fill(0); for (const c of this.sc.cars) this.have[KINDS.indexOf(c.kind)]++;
    const short = Array.from(this.want, (w, i) => w * Math.max(0.05, 1 + (w - this.have[i]) / Math.max(2, w))); // rare kinds stay rare
    const i = weighted(this.sc.rng, short); return KINDS[i < 0 ? 0 : i];
  }

  make(kind: VehicleKind, temper?: Temper): Car {
    const { rng } = this.sc, id = this.id(), c = new Car(id, kind, kind === 'car' ? weighted(rng, [3.4, 2, 1.5, 1.7, 1.6, 1.5]) : rng.int(0, 11), temper ?? temperFor(kind, rng));
    c.colour = kind === 'van' || kind === 'luton' ? (rng.chance(0.62) ? 1 : rng.int(0, 11)) : kind === 'cab' ? (rng.chance(0.85) ? 0 : rng.int(1, 11)) : kind === 'car' || kind === 'suv' ? weighted(rng, [5, 4, 4, 1.3, 4, 2.4, 3, 0.6, 0.4, 3, 0.3, 3.4]) : rng.int(0, 11);
    c.habit = c.two ? rng.range(-0.15, 0.25) : rng.range(-0.12, 0.2); c.shy = rng.range(0.25, 1.3); c.occupied = kind === 'cab' && rng.chance(0.55); c.trip = c.occupied ? rng.range(10, 120) : 0; c.rest = rng.range(0, 20); c.phase = id % 6;
    return c;
  }

  /** Is there room for a vehicle here, with a gap in front and behind to suit the speed? */
  private room(c: Car, x: number, z: number, y: number, h: number, gap: number): boolean {
    const { cars, host } = this.sc;
    for (const o of cars) if (Math.abs(o.x - x) < 40 && Math.abs(o.z - z) < 40 && Math.abs(o.y - y) < 3 && boxGap(x, z, h, c.hl + gap, c.hw + 0.3, o.x, o.z, o.heading, o.hl, o.hw) < 0) return false;
    return Math.hypot(host.cab.x - x, host.cab.z - z) > c.hl + 9 + gap;
  }

  /** Would it stand in a parked car, a post or a wall here? On a bend the lane is clear and the corner of a long car is not. */
  private solid(c: Car, x: number, z: number, y: number, h: number): boolean { for (const s of this.sc.host.map.solidsNear(x, z, c.hl + 0.6)) if (s.minY < y + 1.8 && s.maxY > y + 0.25 && inBox(s.ring, x, z, h, c.hl + 0.1, c.hw + 0.06)) return true; return false; }

  /** Tries once to put a vehicle on a road. `anywhere` ignores whether the player can see it, for filling the streets after a jump. */
  spawn(anywhere: boolean, kind = this.kind()): Car | null {
    if (this.sc.host.streetRules?.offDuty?.has(kind)) return null;
    const { net, rng, host, cars } = this.sc, bus = kind === 'bus' && this.kerb.lines.length ? (this.buses.length ? rng.pick(this.buses) : null) : undefined; if (bus === null) return null;
    const i = bus ? 0 : weighted(rng, this.weight); if (i < 0) return null;
    const line = bus ? this.kerb.lines[bus[0]] : null, d = line ? line.way[bus![1]] : this.roads[i], e = net.edgeOf(d), c = this.make(kind);
    if (host.streetRules?.closed.has(e.id)) return null;
    // You wait twenty minutes for one, and then two come at once.
    if (line && cars.some((o) => o.busRoute === bus![0] && Math.hypot(o.x - this.mx[d >> 1], o.z - this.mz[d >> 1]) < 130) && !rng.chance(0.12)) return null; if (!net.allows(d, c.priv) || net.deadEnd(d, c.priv)) return null;
    if (c.big && !line && (e.width < 5.8 || backStreet(e.cls))) return null;
    const lanes = net.lanesOf(d).filter((l) => (l.kind !== 'bus' || c.priv) && l.links.some((k) => (c.priv ? k.cab : k.car))); if (!lanes.length) return null;
    const lane = kind === 'bus' || c.two ? lanes[0] : rng.pick(lanes), seg = net.lane(lane.id); if (seg.len < c.length + 9 || (!c.two && net.narrow(lane.id))) return null; // nobody starts out in the middle of a junction
    const s = rng.range(c.length, seg.len - c.nose - 0.5), p = seg.path.at(s, { x: 0, y: 0, z: 0, h: 0, i: 0 });
    if (Math.hypot(p.x - this.cx, p.z - this.cz) > NEAR + 20 || (!anywhere && (this.seen(p.x, p.z, p.y) || this.seen(p.x - Math.sin(p.h) * c.length, p.z + Math.cos(p.h) * c.length, p.y)))) return null;
    c.line = c.two ? -Math.max(0, Math.min(1.3, seg.free(-1, s - 3, s + 5) - 0.65)) : 0; const lat = c.two ? c.line : c.habit;
    const x = p.x - Math.sin(p.h) * c.body.axle + Math.cos(p.h) * lat, z = p.z + Math.cos(p.h) * c.body.axle + Math.sin(p.h) * lat, pace = Math.min(seg.limit * 0.75, seg.capAt(s)), gap = anywhere ? rng.range(1.2, 7) : rng.range(4, 9);
    if (host.streetRules?.blocked(x, p.y, z, p.h, c.hl + 2, c.hw) || !this.room(c, x, z, p.y, p.h, gap) || this.solid(c, x, z, p.y, p.h)) return null;
    c.place(seg, s, lat, 0); c.heading = p.h; c.settle();
    // Fast enough to belong, slow enough to stop for whatever is in front.
    let clear = seg.len - s - c.nose; for (const o of cars) { const dx = o.x - x, dz = o.z - z, on = dx * Math.sin(p.h) - dz * Math.cos(p.h); if (on > 0 && on < 60 && Math.abs(-dx * -Math.cos(p.h) + dz * Math.sin(p.h)) < 2.2) clear = Math.min(clear, on - o.hl - c.hl); }
    c.speed = Math.min(pace, Math.sqrt(Math.max(0, 2 * 1.6 * (clear - 2)))); c.route = [seg.id]; c.leg = 0;
    if (line) {
      c.way = line.way; c.busRoute = bus![0]; c.label = `${line.ref}  ${line.to}`; const n = line.stops.findIndex((q) => q.at > bus![1] || (q.at === bus![1] && q.lane === lane.id && q.s > s + 20)); c.busStop = n < 0 ? 999 : n;
    } else if (this.sc.searches > 0) { this.sc.searches--; const goal = this.goalFor(c), r = goal >= 0 ? this.sc.router.find(seg.id, goal, styleOf(c), c.priv) : null; if (r && r.length > 1) { c.route = r; c.goal = goal; } else if (e.length < 60 || backStreet(e.cls)) return null; }
    cars.push(c); return c;
  }

  /** Puts one on this very spot, if there is room for it and the player cannot see it happen. */
  put(kind: VehicleKind, lane: number, s: number, route: number[] = [lane], lat = 0, anyway = false): Car | null {
    const seg = this.sc.net.lane(lane), c = this.make(kind); if (s < c.length + 0.5 || s > seg.len - c.nose - 0.5) return null; const p = seg.path.at(s, { x: 0, y: 0, z: 0, h: 0, i: 0 }), x = p.x - Math.sin(p.h) * c.body.axle + Math.cos(p.h) * lat, z = p.z + Math.cos(p.h) * c.body.axle + Math.sin(p.h) * lat;
    if ((!anyway && this.seen(x, z, p.y)) || !this.room(c, x, z, p.y, p.h, lat ? 0.4 : 1.5) || this.solid(c, x, z, p.y, p.h)) return null; c.place(seg, s, lat, 0); c.heading = p.h; c.settle(); c.route = route; c.leg = 0; this.sc.cars.push(c); return c;
  }

  /** Whether a vehicle can be taken away now. */
  private done(c: Car, over: boolean): boolean {
    if (c.script) return false;
    if (this.sc.host.streetRules?.offDuty?.has(c.kind)) return true;
    const d = Math.hypot(c.x - this.cx, c.z - this.cz);
    if (d > FAR + 90) return true; if (c.edge >= 0 && this.sc.host.streetRules?.closed.has(c.edge) && !c.siren && !this.seen(c.x, c.z, c.y)) return true;
    if (d > FAR || (over && d > 110) || c.stuck > 45) return !this.seen(c.x, c.z, c.y) || (c.stuck > 60 && this.behind(c)); // a hopeless case behind the player's back is nobody's loss
    return false;
  }

  /** Well behind the player, where only the mirrors would show it. */
  private behind(c: Car): boolean { const { cab } = this.sc.host, dx = c.x - cab.x, dz = c.z - cab.z; return dx * Math.sin(cab.heading) - dz * Math.cos(cab.heading) < -14; }

  /** One tick of housekeeping. */
  tick(dt: number, removed: (c: Car) => void): void {
    this.survey(); if ((this.sinceDemand += dt) > 1) { this.sinceDemand = 0; this.demand(); }
    const { cars } = this.sc;
    for (let n = Math.ceil(cars.length / 30); n > 0 && cars.length; n--) {
      this.sweep = (this.sweep + 1) % cars.length; const c = cars[this.sweep];
      if (this.done(c, cars.length > this.target + 2)) { removed(c); cars[this.sweep] = cars[cars.length - 1]; cars.pop(); }
    }
    const short = this.target - cars.length; for (let n = short > 12 ? 3 : short > 0 ? 1 : 0; n > 0; n--) this.spawn(false);
  }

  /** Fills the streets at once. */
  fill(): void {
    this.rx = Infinity; this.survey(); this.demand();
    for (let tries = 0; this.sc.cars.length < this.target && tries < this.target * 14; tries++) { this.sc.searches = 1; this.spawn(true); }
  }
}

/** A steady number for this vehicle, for choices that must not flicker. */
export const whim = (c: Car, salt: number): number => hash01(c.id, salt);
