/**
 * How fast can you get across London? Fares of about two kilometres between real places, driven by the game's own pilot in the
 * real traffic, with what every second of standing still was for. `dev/pace.mjs` runs a lot of them side by side.
 */
import { NO_INPUT, type Place, type Route, type SimMap, type SimWorld, type TrafficSystem } from '../../src/contracts';
import { Pilot, TEMPERS, type Temper } from '../../src/game/pilot';
import { createPeople } from '../../src/sim/people';
import { createTraffic } from '../../src/sim/traffic';
import type { Car } from '../../src/sim/traffic/car';
import { createSimWorld } from '../../src/sim/world';

/** A cab with somebody patient or somebody quick at the wheel, or no cab at all and somebody else's car sent the same way. */
export type Who = 'calm' | 'brisk' | 'other';
export interface Trip { from: string; to: string; metres: number; month: number; minutes: number; seed: number }
/** One spell of standing still. */
export interface Hold { why: 'light' | 'queue at a light' | 'queue' | 'people' | 'other'; seconds: number; at: number; x: number; z: number; /** Seconds by what the first in the queue was waiting for. */ first?: Record<string, number> }
export interface TripResult { trip: Trip; who: Who; arrived: boolean; seconds: number; metres: number; /** Metres a second while on the move. */ moving: number; holds: Hold[]; /** For every light passed: seconds stood still because of it. */ lights: number[]; lifted: number; took: number }

const MPH = 0.44704, DAY = [510, 620, 790, 930, 1050], NIGHT = [1200, 1320, 1410, 60, 150];
/** The same fares every time, so that before and after can be compared: places about two kilometres apart by road, all over the map. */
export function trips(map: SimMap, count: number, when: 'day' | 'night', seed = 1, length: [number, number] = [1500, 2600]): Trip[] {
  const out: Trip[] = [], used = new Set<string>(); let r = seed * 7919 + (when === 'day' ? 1 : 2); const next = (n: number): number => { r = (r * 48271) % 2147483647; return r % n; }, hours = when === 'day' ? DAY : NIGHT;
  const good = (p: Place): boolean => p.kind !== 'bridge' && p.stop.edge >= 0;
  for (let tries = 0; out.length < count && tries < count * 60; tries++) {
    const a = map.places[next(map.places.length)], b = map.places[next(map.places.length)], d = Math.hypot(a.stop.x - b.stop.x, a.stop.z - b.stop.z); if (a === b || !good(a) || !good(b) || used.has(a.id) || d < length[0] * 0.6 || d > length[1]) continue;
    const route = map.graph.route({ edge: a.stop.edge, t: a.stop.t }, { edge: b.stop.edge, t: b.stop.t }, 'cab', { heading: a.stop.heading }); if (!route || route.length < length[0] || route.length > length[1]) continue;
    used.add(a.id); out.push({ from: a.id, to: b.id, metres: route.length, month: 1 + ((out.length * 5) % 12), minutes: hours[out.length % hours.length], seed: seed * 100 + out.length });
  }
  return out;
}

/** A stop line with lights on our way. */
interface Bar { x: number; z: number; /** Direction of travel over it. */ fx: number; fz: number; links: { signal: number; phase: number }[] }
/** Every one of them along a route, in order, whoever is driving it. */
function bars(map: SimMap, route: Route): Bar[] {
  const g = map.graph, out: Bar[] = [];
  for (const s of route.steps) {
    const e = g.edges[s.edge]; if (g.nodes[s.dir === 1 ? e.b : e.a].signal < 0) continue;
    const lanes = e.lanes.map((l) => g.lanes[l]).filter((l) => l.dir === s.dir), links = lanes.flatMap((l) => l.links).flatMap((l) => (l.signal >= 0 ? l.phases.map((phase) => ({ signal: l.signal, phase })) : [])); if (!lanes.length || !links.length) continue;
    const q = lanes[0].pts, n = q.length, dx = q[n - 3] - q[n - 6], dz = q[n - 1] - q[n - 4], d = Math.hypot(dx, dz) || 1; out.push({ x: q[n - 3], z: q[n - 1], fx: dx / d, fz: dz / d, links });
  }
  return out;
}

export interface How { /** Traffic and people, 0 for an empty city. */ density?: number; /** No light is ever red. */ green?: boolean }
export function drive(map: SimMap, trip: Trip, who: Who, how: How = {}): TripResult {
  const began = performance.now(), from = map.place(trip.from).stop, to = map.place(trip.to).stop, limit = 20 * 60 * 60;
  let streets!: TrafficSystem; const start = { x: from.x, z: from.z, heading: from.heading }, d = how.density ?? 1, world = createSimWorld({ map, seed: trip.seed, clock: { month: trip.month, day: 12, minutes: trip.minutes }, cab: start, density: { traffic: d, people: d }, traffic: (h) => (streets = createTraffic(h)), people: createPeople });
  if (how.green) world.signal = () => 'green';
  return who === 'other' ? other(world, streets, trip, to, began, limit) : human(world, trip, TEMPERS[who], who, to, began, limit);
}

/** Watches a pilot drive, and says what every second of standing still was for. Tick it after the world. */
export class Meter {
  readonly holds: Hold[] = []; /** For every light passed: seconds stood still because of it. */ readonly lights: number[] = []; metres = 0; still = 0; ticks = 0; private hold: Hold | null = null; private waited = 0; private ahead = '';
  constructor(private readonly world: SimWorld, private readonly pilot: Pilot) {}
  private route: Route | null = null; private way: Bar[] = [];
  tick(): void {
    const { cab } = this.world, v = Math.abs(cab.speed); this.metres += v / 60; this.ticks++; if (this.pilot.route !== this.route) { this.route = this.pilot.route; this.way = this.route ? bars(this.world.map, this.route) : []; }
    // The next stop line on the way, how far our nose is from it, and how long it has kept us.
    const far = (b: Bar): number => { const dx = b.x - cab.x, dz = b.z - cab.z, on = dx * b.fx + dz * b.fz; return Math.abs(dx * b.fz - dz * b.fx) > 12 ? Math.hypot(dx, dz) : on - 2.4; };
    while (this.way.length && far(this.way[0]) < -2.5) this.way.shift();
    const line = this.way[0], gap = line ? far(line) : 999, at = line ? `${line.x} ${line.z}` : ''; if (at !== this.ahead) { if (this.ahead) this.lights.push(this.waited); this.waited = 0; this.ahead = at; }
    if (v > 0.5) { if (this.hold) { if (this.hold.seconds > 1.5) this.holds.push(this.hold); this.hold = null; } return; }
    this.still++; const h0 = this.hold, red = !!line && !line.links.some((k) => this.world.signal(k.signal, k.phase) === 'green'), front = inFront(this.world), why: Hold['why'] = front ? (gap < 90 && (red || h0?.why === 'queue at a light') ? 'queue at a light' : 'queue') : red && gap < 7 ? 'light' : onFoot(this.world) ? 'people' : 'other';
    if (gap < 90) this.waited += 1 / 60; const h = (this.hold ??= { why, seconds: 0, at: this.ticks / 60, x: cab.x, z: cab.z, first: {} }); if (front) { const f = head(front); h.first![f] = (h.first![f] ?? 0) + 1 / 60; }
    if (h.why === 'other' || (h.why === 'queue' && why === 'queue at a light')) h.why = why; h.seconds += 1 / 60;
  }
  /** Metres a second while on the move. */ get moving(): number { return this.metres / Math.max(1, (this.ticks - this.still) / 60); }
}

function human(world: SimWorld, trip: Trip, temper: Temper, who: Who, to: Place['stop'], began: number, limit: number): TripResult {
  const pilot = new Pilot(world, temper), meter = new Meter(world, pilot); let tick = 0, lifted = 0; pilot.go({ edge: to.edge, t: to.t }, to);
  for (; tick < limit; tick++) { world.step(pilot.drive(1 / 60)); meter.tick(); if (pilot.stalled > 40) { pilot.lift(); lifted++; } if (pilot.far < 5 && Math.abs(world.cab.speed) < 0.4) break; }
  return { trip, who, arrived: tick < limit, seconds: tick / 60, metres: meter.metres, moving: meter.moving, holds: meter.holds, lights: meter.lights, lifted, took: (performance.now() - began) / 1000 };
}

/** Down the queue to the first in it: who is it, and what are they waiting for? */
function head(o: Car): string { for (let i = 0; i < 14; i++) { const n = o.lead as Car | null; if (!n || typeof n.kind !== 'string' || Math.abs(n.speed) > 1.5 || o.why === 'red' || o.why === 'give way') break; o = n; } return o.halt?.stopped ? `${o.kind} at the kerb: ${o.halt.kind}` : o.lead && typeof (o.lead as Car).kind !== 'string' ? 'waiting for the cab' : o.why; }

/** Is somebody walking or standing right in front of the cab? */
function onFoot(world: SimWorld): boolean { const { cab } = world, fx = Math.sin(cab.heading), fz = -Math.cos(cab.heading); return world.peds.some((p) => { const dx = p.x - cab.x, dz = p.z - cab.z, on = dx * fx + dz * fz; return on > 1 && on < 9 && Math.abs(-dx * fz + dz * fx) < 1.8 && Math.abs(p.y - cab.y) < 3; }); }

/** What is standing or crawling right in front of the cab, if anything? */
function inFront(world: SimWorld): Car | null {
  const { cab } = world, fx = Math.sin(cab.heading), fz = -Math.cos(cab.heading);
  for (const o of world.vehicles) { const dx = o.x - cab.x, dz = o.z - cab.z, on = dx * fx + dz * fz; if (on > 0 && on < o.length / 2 + 7 && Math.abs(-dx * fz + dz * fx) < 1.9 && Math.abs(o.y - cab.y) < 3 && o.speed < 2) return o as unknown as Car; } return null;
}

/** The same way in somebody else's car: it is put on the road beside the cab, and the cab stays where it is relative to it, as a camera would. */
function other(world: SimWorld, streets: TrafficSystem, trip: Trip, to: Place['stop'], began: number, limit: number): TripResult {
  const { cab, map } = world, holds: Hold[] = []; let metres = 0, still = 0, tick = 0; let hold = null as Hold | null;
  const route = map.graph.route({ edge: map.place(trip.from).stop.edge, t: map.place(trip.from).stop.t }, { edge: to.edge, t: to.t }, 'car', { heading: cab.heading }) ?? map.graph.route({ x: cab.x, z: cab.z }, { edge: to.edge, t: to.t }, 'car'); if (!route) return { trip, who: 'other', arrived: false, seconds: 0, metres: 0, moving: 0, holds, lights: [], lifted: 0, took: 0 };
  const id = streets.spawn({ kind: 'car', x: route.pts[0], z: route.pts[2], heading: cab.heading, route: route.pts, pace: 30 }), me = world.vehicles.find((v) => v.id === id) as unknown as Car;
  for (; tick < limit; tick++) {
    // The world is only busy round the cab, so the cab floats along above it, out of everybody's way.
    cab.x = me.x; cab.z = me.z; cab.y = me.y + 60; cab.heading = me.heading; cab.vx = Math.sin(me.heading) * me.speed; cab.vz = -Math.cos(me.heading) * me.speed; cab.speed = 0; world.step(NO_INPUT); const v = me.speed; metres += v / 60;
    if (me.script?.done || Math.hypot(me.x - to.x, me.z - to.z) < 14) break; if (v > 0.5) { if (hold) { if (hold.seconds > 1.5) holds.push(hold); hold = null; } continue; }
    still++; const why: Hold['why'] = me.why === 'red' ? (me.stopGap < 3 ? 'light' : 'queue at a light') : me.why === 'person' || me.why === 'crossing' ? 'people' : me.lead ? 'queue' : 'other'; if (!hold) hold = { why, seconds: 0, at: tick / 60, x: me.x, z: me.z }; hold.seconds += 1 / 60;
  }
  return { trip, who: 'other', arrived: tick < limit, seconds: tick / 60, metres, moving: metres / Math.max(1, (tick - still) / 60), holds, lights: [], lifted: 0, took: (performance.now() - began) / 1000 };
}

// ---- Printing it ----

const q = (a: number[], f: number): number => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(f * s.length))] : 0; }, mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export function summary(title: string, all: TripResult[]): string {
  const r = all.filter((t) => t.arrived), per2 = r.map((t) => (t.seconds / t.metres) * 2000), lights = r.flatMap((t) => t.lights), holds = r.flatMap((t) => t.holds), sum = (w: Hold['why']): number => holds.filter((h) => h.why === w).reduce((n, h) => n + h.seconds, 0), km = r.reduce((n, t) => n + t.metres, 0) / 1000, share = (w: Hold['why']): string => `${w} ${(sum(w) / km).toFixed(0)}`;
  return [
    `${title}: ${r.length} of ${all.length} arrived${all.some((t) => t.lifted) ? `, lifted ${all.reduce((n, t) => n + t.lifted, 0)} times` : ''}`,
    `  2 km takes ${clock(mean(per2))} on average (middle ${clock(q(per2, 0.5))}, best ${clock(q(per2, 0))}, worst ${clock(q(per2, 1))}); ${(mean(r.map((t) => t.moving)) / MPH).toFixed(1)} mph on the move, ${((km * 1000) / r.reduce((n, t) => n + t.seconds, 0) / MPH).toFixed(1)} with stops`,
    `  standing still, seconds a km: ${(['light', 'queue at a light', 'queue', 'people', 'other'] as const).map(share).join(', ')}`,
    `  lights: ${(lights.length / km).toFixed(1)} a km, stopped at ${Math.round((100 * lights.filter((s) => s > 1.5).length) / Math.max(1, lights.length))}%, cost when stopped ${q(lights.filter((s) => s > 1.5), 0.5).toFixed(0)} s (90% under ${q(lights.filter((s) => s > 1.5), 0.9).toFixed(0)}, worst ${q(lights, 1).toFixed(0)}), over 12 s ${Math.round((100 * lights.filter((s) => s > 12).length) / Math.max(1, lights.length))}%`,
    `  first in the queue: ${top(holds)}`,
    `  longest single wait ${q(holds.map((h) => h.seconds), 1).toFixed(0)} s, waits over 25 s ${holds.filter((h) => h.seconds > 25).length} in ${r.length} trips`,
  ].join('\n');
}
/** What the first in each queue was waiting for, most seconds first. */
function top(holds: Hold[]): string { const by = new Map<string, number>(); let all = 0; for (const h of holds) for (const [k, s] of Object.entries(h.first ?? {})) { by.set(k, (by.get(k) ?? 0) + s); all += s; } return [...by].sort((x, y) => y[1] - x[1]).slice(0, 9).map(([k, s]) => `${k} ${Math.round((100 * s) / all)}%`).join(', ') || 'no queues'; }
/** The waits that hurt most, for finding out why. */
export const worst = (all: TripResult[], n = 8): string[] => all.flatMap((t) => t.holds.map((h) => ({ t, h }))).sort((a, b) => b.h.seconds - a.h.seconds).slice(0, n).map(({ t, h }) => `  ${h.seconds.toFixed(0)} s, ${h.why}, at ${h.x.toFixed(0)},${h.z.toFixed(0)} ${clock(h.at)} into ${t.trip.from} to ${t.trip.to} (${t.who}, ${clock(t.trip.minutes)}, month ${t.trip.month}, seed ${t.trip.seed})`);
