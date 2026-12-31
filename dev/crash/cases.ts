/**
 * The crash bench: puts the cab in front of something real in the real streets, drives into it at a chosen speed and watches what happens.
 * Plain simulation, the same in Node (`dev/crash/numbers.ts`) and in the browser (`dev/crash/strips.mjs`), so the numbers belong to the pictures.
 */
import { NO_INPUT, wrapAngle, type CabInput, type Lane, type SimMap, type SimWorld, type Solid, type SolidKind, type Vehicle, type VehicleKind } from '../../src/contracts';
import type { Car } from '../../src/sim/traffic/car';
import { boxGap, inBox } from '../../src/sim/traffic/geom';
import { insideRing } from '../../src/sim/vehicle/collide';
import { CAB } from '../../src/sim/vehicle/spec';

export const MPH = 0.44704;
const HL = CAB.length / 2, HW = CAB.width / 2;

/** Something on wheels, put there a third of a second before the bang so that it is a bang. */
interface Mark { kind: VehicleKind; /** Heading against the cab's, degrees: 0 the same way, 180 nose to nose, 90 across from left to right. */ turn?: number; /** Its speed, mph. */ mph?: number; /** Metres to the right of the cab's line. */ off?: number; /** Metres of clear road between bumpers for those behind it. */ queue?: number; /** Others in front of the first one. */ more?: number }
export interface Case {
  name: string; /** What it is about, in words. */ what: string;
  /** Moving things: on the bridge. */ mark?: Mark;
  /** Standing things: the nearest of that sort that can be got at, from that angle to the road, degrees. */ solid?: SolidKind; near?: [number, number]; within?: number; slant?: number;
  /** The cab stands and somebody else does the hitting: from behind or from the side. */ hitBy?: Mark;
  /** Keep the foot down after the bang. */ foot?: boolean; /** Sideways: the handbrake and full lock this long before. */ slide?: boolean; speeds?: number[];
}
const BRIDGE: [number, number] = [310, 330];
export const CASES: Case[] = [
  { name: 'rear-car', what: 'into the back of a standing car', mark: { kind: 'car' } },
  { name: 'rear-moving', what: 'into the back of a car doing 10', mark: { kind: 'car', mph: 10 }, speeds: [20, 30, 45] },
  { name: 'corner-car', what: 'its corner, half a car out', mark: { kind: 'car', off: 1.1 } },
  { name: 'head-on', what: 'nose to nose with a car doing 15', mark: { kind: 'car', turn: 180, mph: 15 } },
  { name: 'flank-car', what: 'into the side of a car', mark: { kind: 'car', turn: 90 } },
  { name: 'flank-back', what: 'into the back half of a crossing car', mark: { kind: 'car', turn: 90, mph: 10, off: -2.2 } },
  { name: 'slant-car', what: 'at 30 degrees into a car', mark: { kind: 'car', turn: -30 } },
  { name: 'queue', what: 'into the back of four in a queue', mark: { kind: 'car', more: 3, queue: 1.4 } },
  { name: 'van', what: 'into the back of a van', mark: { kind: 'van' } },
  { name: 'bus-rear', what: 'into the back of a bus', mark: { kind: 'bus' } },
  { name: 'bus-flank', what: 'into the side of a bus', mark: { kind: 'bus', turn: 90 } },
  { name: 'cycle', what: 'at a cyclist from behind', mark: { kind: 'cycle', mph: 9 } },
  { name: 'cycle-across', what: 'at a cyclist crossing', mark: { kind: 'cycle', turn: 90, mph: 8 } },
  { name: 'moped', what: 'at a moped from behind', mark: { kind: 'moped', mph: 9 } },
  { name: 'cycle-still', what: 'at a cyclist waiting', mark: { kind: 'cycle' } },
  { name: 'sideways', what: 'sliding sideways into a car', mark: { kind: 'car', turn: 60 }, slide: true, speeds: [20, 30, 45] },
  { name: 'parked', what: 'into a parked car', solid: 'parked', slant: 20 },
  { name: 'railing', what: 'the rail of the bridge', solid: 'railing', near: BRIDGE, slant: 30 },
  { name: 'wall-bridge', what: 'the parapet', solid: 'wall', near: BRIDGE, slant: 30 },
  { name: 'post', what: 'a lamp post', solid: 'post', slant: 25 },
  { name: 'bollard', what: 'a bollard', solid: 'bollard', slant: 25 },
  { name: 'tree', what: 'a tree', solid: 'tree', slant: 25 },
  { name: 'shop', what: 'a shop front, head on', solid: 'building', near: [-250, -1005], slant: 90 },
  { name: 'shop-slant', what: 'a shop front at an angle', solid: 'building', near: [-250, -1005], slant: 25 },
  { name: 'hit-behind', what: 'standing, hit from behind by a car', hitBy: { kind: 'car', mph: 20 }, speeds: [0] },
  { name: 'hit-side', what: 'standing, hit in the side by a van', hitBy: { kind: 'van', turn: 90, mph: 20 }, speeds: [0] },
  { name: 'hit-bus', what: 'standing, hit from behind by a bus', hitBy: { kind: 'bus', mph: 15 }, speeds: [0] },
  { name: 'foot-car', what: 'into a standing car, foot down', mark: { kind: 'car' }, foot: true, speeds: [20] },
  { name: 'foot-shop', what: 'a shop front, foot down', solid: 'building', near: [-250, -1005], slant: 90, foot: true, speeds: [20] },
  { name: 'foot-post', what: 'a lamp post, foot down', solid: 'post', slant: 25, foot: true, speeds: [20] },
];
export const SPEEDS = [10, 20, 30, 45];
export const speedsOf = (c: Case): number[] => c.speeds ?? SPEEDS;

const laneAt = (l: Lane, s: number): { x: number; y: number; z: number; h: number } => {
  const p = l.pts; let left = s; for (let i = 3; i < p.length; i += 3) { const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], n = Math.hypot(dx, dz); if (left <= n || i + 3 >= p.length) { const f = Math.min(1, left / (n || 1)); return { x: p[i - 3] + dx * f, y: p[i - 2] + (p[i + 1] - p[i - 2]) * f, z: p[i - 1] + dz * f, h: Math.atan2(dx, -dz) }; } left -= n; } return { x: p[0], y: p[1], z: p[2], h: 0 };
};
/** The longest lane of Westminster Bridge. */
export const bridge = (map: SimMap): Lane => map.graph.lanes.filter((l) => map.graph.names[map.graph.edges[l.edge].name] === 'Westminster Bridge' && l.kind === 'all').sort((a, b) => b.length - a.length)[0];

/** Metres it takes to get up to that speed on the bench, with some to settle. */
const runUp = (v: number): number => 3 + (v * v) / 22 + v * 0.2;

export interface Spot { x: number; y: number; z: number; h: number; solid?: Solid }
/** A free straight run at a thing of that sort, off the nearest road, at an angle to it. */
export function approach(map: SimMap, kind: SolidKind, near: [number, number], slant: number, run: number): Spot | null {
  const all: Solid[] = [], seen = new Set<number>(); for (let r = 0; r <= 420 && all.length < 400; r += 60) for (let a = 0; a < (r ? 12 : 1); a++) for (const s of map.solidsNear(near[0] + Math.sin(a * 0.5236) * r, near[1] + Math.cos(a * 0.5236) * r, 32)) if (s.kind === kind && !seen.has(s.id)) { seen.add(s.id); all.push(s); }
  const far = (s: Solid): number => Math.hypot((s.minX + s.maxX) / 2 - near[0], (s.minZ + s.maxZ) / 2 - near[1]); all.sort((a, b) => far(a) - far(b));
  for (const s of all) {
    const e = map.graph.nearestEdge((s.minX + s.maxX) / 2, (s.minZ + s.maxZ) / 2, { maxDist: 25 }); if (!e) continue; const edge = map.graph.edges[e.edge]; if (edge.width < 5 || edge.layer < 0) continue;
    const p = edge.pts; let left = e.t, road = 0; for (let i = 3; i < p.length; i += 3) { const dx = p[i] - p[i - 3], dz = p[i + 2] - p[i - 1], n = Math.hypot(dx, dz); road = Math.atan2(dx, -dz); if (left <= n) break; left -= n; }
    if (e.t < 8 || e.t > edge.length - 8) continue; const base = edge.pts[1], out: Spot[] = [];
    for (let i = 0, k = s.ring.length - 2; i < s.ring.length; k = i, i += 2) {
      const n = Math.hypot(s.ring[i] - s.ring[k], s.ring[i + 1] - s.ring[k + 1]), steps = Math.max(1, Math.floor(n / 5));
      for (let m = 0; m < steps; m++) for (const way of [0, Math.PI]) for (const side of [1, -1]) {
        const f = (m + 0.5) / steps, tx = s.ring[k] + (s.ring[i] - s.ring[k]) * f, tz = s.ring[k + 1] + (s.ring[i + 1] - s.ring[k + 1]) * f, h = road + way + side * slant * (Math.PI / 180), sh = Math.sin(h), ch = Math.cos(h);
        const nx = -(s.ring[i + 1] - s.ring[k + 1]) / n, nz = (s.ring[i] - s.ring[k]) / n; if (Math.abs(nx * sh - nz * ch) < Math.sin((Math.min(80, slant) * Math.PI) / 180) * 0.7 && n > 3) continue; // meets it at about that angle
        const x = tx - sh * (run + HL), z = tz + ch * (run + HL), g = map.ground(x, z, base); if (g.surface === 8 || Math.abs(g.y - s.minY) > 1.2) continue;
        let free = true; for (let d = 0; d < run - 0.6 && free; d += 1.2) { const cx = x + sh * d, cz = z - ch * d; if (map.ground(cx, cz, g.y).surface === 8) free = false; for (const o of map.solidsNear(cx, cz, 3)) if (o.maxY > g.y + 0.3 && o.minY < g.y + 1.5 && (inBox(o.ring, cx, cz, h, HL + 0.25, HW + 0.25) || insideRing(o.ring, cx, cz))) { free = false; break; } }
        if (free) out.push({ x, y: g.y, z, h: wrapAngle(h), solid: s });
      }
    }
    if (out.length) return out[Math.floor(out.length / 2)];
  }
  return null;
}

/** An ordinary driver in an ordinary car, exactly there. */
export function put(world: SimWorld, lane: Lane, kind: VehicleKind, x: number, z: number, h: number, speed: number, variant = 1): Car {
  const { map } = world, id = world.spawnVehicle({ kind, x: lane.pts[0], z: lane.pts[2], heading: h, route: lane.pts, vacant: true }), c = (world.vehicles as readonly Vehicle[]).find((v) => v.id === id) as Car;
  c.script = null; c.way = null; c.end = null; c.trip = 0; c.route = [lane.id]; c.leg = 0; c.colour = 4; if (kind === 'car' && c.variant !== variant) { /* whatever the dice gave: the size goes with it */ }
  const seg = c.plan[0], fx = x + Math.sin(h) * c.body.axle, fz = z - Math.cos(h) * c.body.axle, s = seg.path.project(fx, fz, seg.len / 2, seg.len, seg.len), lat = seg.path.lateral(fx, fz, s);
  c.place(seg, s, lat, speed); c.fx = fx; c.fz = fz; c.heading = h; c.settle(); c.y = map.ground(x, z, c.y).y; c.line = c.aim = lat; c.age = 1; return c;
}

export interface Moment { t: number; cab: { x: number; y: number; z: number; h: number; v: number; pitch: number; roll: number; ground: number }; cars: { id: number; kind: string; x: number; y: number; z: number; h: number; v: number; ground: number; why: string; braking: boolean; gap: number }[] }
export interface Bench {
  world: SimWorld; /** What the driver does in this tick. */ read(): CabInput; /** Call after every tick. */ after(): void; /** Seconds since the bang, or before it: NaN until it is near. */ readonly t: number; readonly done: boolean;
  cars: Car[]; bangs: { t: number; impulse: number; with: string; id: number }[]; other: { t: number; what: string }[]; log: Moment[]; near(id: number): number;
}

/**
 * Sets a case up in an empty street. Then: `world.step(bench.read()); bench.after()` until `done`.
 * The engine and tyres of the run-up are borrowed: a second and a half to 45 mph. They are the cab's own again before the bang.
 */
export function bench(world: SimWorld, c: Case, mph: number, seconds = 6): Bench | null {
  const { map } = world, v = mph * MPH, lane = bridge(map), run = runUp(v); let cleared = false;
  world.density.traffic = 0; world.density.people = 0;
  let spot: Spot | null; const by = c.hitBy, mark = c.mark;
  if (c.solid) { const place = map.places.find((p) => p.id === 'big-ben') ?? map.places[0]; spot = approach(map, c.solid, c.near ?? [place.x, place.z], c.slant ?? 30, run); } else { // down the middle of the bridge, with room on either side
    const e = map.graph.edges[lane.edge], at = laneAt(lane, 40); let best = Infinity, x = at.x, z = at.z; for (let i = 3; i < e.pts.length; i += 3) for (let k = 0; k <= 20; k++) { const px = e.pts[i - 3] + ((e.pts[i] - e.pts[i - 3]) * k) / 20, pz = e.pts[i - 1] + ((e.pts[i + 2] - e.pts[i - 1]) * k) / 20, d = Math.hypot(px - at.x, pz - at.z); if (d < best) { best = d; x = px; z = pz; } } spot = { ...at, x, z };
  }
  if (!spot) return null;
  world.placeCab(spot.x, spot.z, spot.h, spot.y); const cars: Car[] = [], cab = world.cab;
  if (Math.hypot(cab.x - spot.x, cab.z - spot.z) > 1.5) return null;
  for (const o of [...world.vehicles]) world.removeVehicle(o.id); const h0 = cab.heading;
  let phase: 'run' | 'wait' | 'go' = by ? 'wait' : 'run', hitAt = NaN, tick = 0, marked = false, began = NaN; const bangs: Bench['bangs'] = [], other: Bench['other'] = [], log: Moment[] = [];
  const stop = (): number => (tick - (Number.isNaN(hitAt) ? began : hitAt)) / 60;
  const offs = [world.on('collision', (e) => { if (Number.isNaN(hitAt)) hitAt = tick; bangs.push({ t: stop(), impulse: e.impulse, with: e.with, id: e.id }); }), world.on('rescued', () => other.push({ t: stop(), what: 'rescued' })), world.on('horn', (e) => other.push({ t: stop(), what: `horn ${e.why}` }))];
  const near = (id: number): number => { const o = world.vehicles.find((k) => k.id === id); return o ? boxGap(cab.x, cab.z, cab.heading, HL, HW, o.x, o.z, o.heading, o.length / 2, o.width / 2) : Infinity; };
  const place = (m: Mark, dist: number, speed: number): void => {
    const turn = ((m.turn ?? 0) * Math.PI) / 180, h = cab.heading + turn, sh = Math.sin(cab.heading), ch = Math.cos(cab.heading), off = m.off ?? 0;
    const probe = put(world, lane, m.kind, cab.x, cab.z, h, speed), half = Math.abs(Math.cos(turn)) * probe.hl + Math.abs(Math.sin(turn)) * probe.hw, late = 0.35, on = HL + dist + half, back = speed * late;
    const at = (d: number): [number, number] => [cab.x + sh * d + ch * off - Math.sin(h) * back * Math.abs(Math.sin(turn)), cab.z - ch * d + sh * off + Math.cos(h) * back * Math.abs(Math.sin(turn))];
    const [x, z] = at(on); world.removeVehicle(probe.id); const first = put(world, lane, m.kind, x, z, h, speed); cars.push(first); let d = on + first.hl;
    for (let i = 0; i < (m.more ?? 0); i++) { const n = put(world, lane, 'car', x, z, h, speed), [qx, qz] = at(d + (m.queue ?? 1.5) + n.hl); world.removeVehicle(n.id); const q = put(world, lane, 'car', qx, qz, h, speed); d += (m.queue ?? 1.5) + 2 * q.hl; cars.push(q); }
  };
  return {
    world, cars, bangs, other, log, near,
    get t() { return Number.isNaN(hitAt) ? (Number.isNaN(began) ? NaN : (tick - began) / 60 - 0.35) : (tick - hitAt) / 60; },
    get done() { const end = !Number.isNaN(hitAt) ? tick - hitAt > seconds * 60 : !Number.isNaN(began) ? tick - began > (seconds + 0.35) * 60 : tick > 1200; if (end && offs.length) { for (const off of offs.splice(0)) off(); const from = Number.isNaN(hitAt) ? began + 21 : hitAt; for (const m of log) m.t = (m.t - from) / 60; } return end; },
    read() {
      const u = cab.speed; if (!cleared) { cleared = true; }
      if (phase === 'wait') { if (tick === 30) { const m = by!, turn = ((m.turn ?? 0) * Math.PI) / 180, speed = (m.mph ?? 20) * MPH, h = cab.heading + turn, probe = put(world, lane, m.kind, cab.x, cab.z, h, speed), reach = probe.hl + Math.abs(Math.cos(turn)) * HL + Math.abs(Math.sin(turn)) * HW + speed * 0.3; world.removeVehicle(probe.id); cars.push(put(world, lane, m.kind, cab.x - Math.sin(h) * reach, cab.z + Math.cos(h) * reach, h, speed)); began = tick; } return { ...NO_INPUT, brake: 0.15 }; }
      if (phase === 'run') {
        if (u < v) { Object.assign(world.tuning, { power: 4, grip: 3 }); return { ...NO_INPUT, throttle: 1, steer: Math.max(-1, Math.min(1, wrapAngle(h0 - cab.heading) * 4)) }; }
        Object.assign(world.tuning, { power: 1, grip: 1 }); phase = 'go'; if (!mark) began = tick;
      }
      if (mark && !marked) { marked = true; began = tick; const m = mark, along = (m.mph ?? 0) * MPH * Math.cos(((m.turn ?? 0) * Math.PI) / 180); place(m, Math.max(0.3, (u - along) * 0.35), (m.mph ?? 0) * MPH); }
      const t = Number.isNaN(hitAt) ? -1 : (tick - hitAt) / 60;
      if (t < 0 && c.slide) return { ...NO_INPUT, handbrake: true, steer: 1 };
      if (t < 0) return { ...NO_INPUT, throttle: u < v ? 0.5 : 0.1 };
      // Somebody who has just hit something: a moment of nothing, then the brake, and off again after a breath.
      if (c.foot) return { ...NO_INPUT, throttle: 1 };
      return t < 0.3 ? { ...NO_INPUT, throttle: 0.3 } : t < 2.5 ? { ...NO_INPUT, brake: 0.7 } : NO_INPUT;
    },
    after() {
      tick++; if (Number.isNaN(began)) return;
      log.push({ t: tick, cab: { x: cab.x, y: cab.y, z: cab.z, h: cab.heading, v: Math.hypot(cab.vx, cab.vz), pitch: cab.pitch, roll: cab.roll, ground: map.ground(cab.x, cab.z, cab.y).y },
        cars: cars.map((o) => ({ id: o.id, kind: o.kind, x: o.x, y: o.y, z: o.z, h: o.heading, v: o.sliding ? Math.hypot(o.kx, o.kz) : o.speed, ground: map.ground(o.x, o.z, o.y).y, why: world.vehicles.some((k) => k.id === o.id) ? o.why : 'GONE', braking: o.braking, gap: near(o.id) })) });
    },
  };
}
