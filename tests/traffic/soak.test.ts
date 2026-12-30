import { describe, expect, it } from 'vitest';
import { NO_INPUT, wrapAngle, type CabInput, type LaneLink, type Ped, type PedAnim, type PeopleSystem, type SignalColour, type SimWorld, type SystemHost, type TrafficSystem, type Vehicle, type VehicleKind } from '../../src/contracts';
import { createRng } from '../../src/sim/rng';
import { VEHICLE_SIZE, fixedSignal } from '../../src/sim/stubs';
import { boxGap, inRing } from '../../src/sim/traffic/geom';
import { gridMap } from '../fixtures/gridMap';
import { Roads, compareRuns, formatReport, inSight, lineOf, runSoak, setUp, type Fault, type SoakOptions, type SoakReport, type What } from './soak';

/** Is the instrument right? Everything here is acted out by puppets, so we know what the answer has to be. */
const map = gridMap(), g = map.graph;

// ---- Puppets ----

interface Pose { x: number; y?: number; z: number; heading: number; /** What it says its speed is. Left out: the truth. */ speed?: number }
type Light = (group: number, phase: number, t: number) => SignalColour;
/** Does exactly as told: where it is at every moment, or null while it is not there. */
interface Puppet { kind: VehicleKind; at(t: number, dt: number, light: (k: LaneLink) => SignalColour): Pose | null; more?: Partial<Vehicle> & Record<string, unknown> }
interface Person { at(t: number): Pose | null; anim?: PedAnim; more?: Partial<Ped> }
const timer: Light = (s, p, t) => fixedSignal(g.signals[s], p, t);

const traffic = (puppets: Puppet[], lights: Light = timer) => (h: SystemHost): TrafficSystem => {
  const vehicles: Vehicle[] = [], bodies = puppets.map(({ kind, more }, i): Vehicle => ({ id: i + 1, kind, x: 0, y: 0, z: 0, heading: 0, pitch: 0, speed: 0, steer: 0, length: VEHICLE_SIZE[kind].length, width: VEHICLE_SIZE[kind].width, colour: 0, variant: 0, braking: false, indicator: 0, siren: false, label: '', edge: -1, lane: -1, occupied: false, ...more }));
  const shownBefore = new Set<number>(), shown = (k: LaneLink): SignalColour => (k.signal < 0 ? 'green' : lights(k.signal, k.phases[0], h.time));
  const play = (dt: number): void => {
    vehicles.length = 0; puppets.forEach((p, i) => { const v = bodies[i], q = p.at(h.time, dt, shown); if (!q) return; const moved = dt && shownBefore.has(v.id) ? Math.hypot(q.x - v.x, q.z - v.z) / dt : 0; shownBefore.add(v.id); Object.assign(v, { x: q.x, z: q.z, heading: q.heading, speed: q.speed ?? moved, y: q.y ?? map.ground(q.x, q.z, v.y || map.terrain(q.x, q.z)).y }); vehicles.push(v); });
  };
  play(0); return { vehicles, step: play, signal: (s, p) => lights(s, p, h.time), pedSignal: () => 'stop', spawn: () => 0, remove: () => {}, knock: () => {}, mass: () => 1000, reset: () => {} };
};
const people = (cast: Person[]) => (h: SystemHost): PeopleSystem => {
  const peds: Ped[] = [], bodies = cast.map(({ anim = 'walk', more }, i): Ped => ({ id: i + 1, x: 0, y: 0, z: 0, heading: 0, speed: 0, anim, look: 0, character: '', phase: 0, hailing: false, ...more }));
  const play = (dt: number): void => { peds.length = 0; cast.forEach((c, i) => { const p = bodies[i], q = c.at(h.time); if (!q) return; const moved = dt && p.x ? Math.hypot(q.x - p.x, q.z - p.z) / dt : 0; Object.assign(p, { x: q.x, z: q.z, heading: q.heading, speed: q.speed ?? moved, y: q.y ?? map.ground(q.x, q.z, map.terrain(q.x, q.z)).y }); peds.push(p); }); };
  play(0); return { peds, step: play, spawn: () => 0, set: () => {}, remove: () => {}, reset: () => {} };
};

/** Lanes, and the links between them, as one line to drive along. Lane ids are those of the test map. */
class Road {
  readonly x: number[] = []; readonly z: number[] = []; readonly s: number[] = []; readonly links: { from: number; to: number; link: LaneLink }[] = []; readonly length: number;
  constructor(...lanes: number[]) {
    const add = (p: ArrayLike<number>): void => { for (let i = 0; i < p.length; i += 3) { const n = this.x.length, d = n ? Math.hypot(p[i] - this.x[n - 1], p[i + 2] - this.z[n - 1]) : 1; if (d < 0.01) continue; this.x.push(p[i]); this.z.push(p[i + 2]); this.s.push(n ? this.s[n - 1] + d : 0); } };
    lanes.forEach((id, i) => { add(g.lanes[id].pts); const link = g.lanes[id].links.find((k) => k.to === lanes[i + 1]) ?? (i === lanes.length - 1 ? g.lanes[id].links.find((k) => k.to === lanes[0]) : undefined); if (!link) { if (i < lanes.length - 1) throw new Error(`no way from lane ${id} to ${lanes[i + 1]}`); return; } const from = this.s.at(-1)!; add(link.pts); this.links.push({ from, to: this.s.at(-1)!, link }); });
    this.length = this.s.at(-1)!;
  }
  point(s: number): { x: number; z: number } { let i = 0; while (i < this.s.length - 2 && this.s[i + 1] < s) i++; const f = (s - this.s[i]) / (this.s[i + 1] - this.s[i]); return { x: this.x[i] + (this.x[i + 1] - this.x[i]) * f, z: this.z[i] + (this.z[i + 1] - this.z[i]) * f }; }
  /** Middle of a vehicle `s` metres along and `right` metres to the right, pointing the way its wheels would. */
  pose(s: number, right = 0): Pose { const p = this.point(s), a = this.point(s - 1.3), b = this.point(s + 1.3), h = Math.atan2(b.x - a.x, a.z - b.z); return { x: p.x + Math.cos(h) * right, z: p.z + Math.sin(h) * right, heading: h }; }
}
/** Metres done `t` seconds in by someone who drives at `v` and pulls up, gently, from second `at`. */
const pullUp = (v: number, at: number, t: number, brakes = 2.5): number => { const u = Math.min(Math.max(0, t - at), v / brakes); return v * Math.min(t, at) + v * u - (brakes * u * u) / 2; };
/** Drives along at a steady speed. */
const steady = (kind: VehicleKind, road: Road, s0: number, v: number, right = 0): Puppet => ({ kind, at: (t) => road.pose(s0 + v * t, right) });

/** Good drivers going round the block, all left turns: they keep their distance, stop at red, slow down for bends, and the bus calls at its stop. */
const goodDrivers = (kinds: VehicleKind[]): Puppet[] => {
  const road = new Road(21, 17, 65, 35, 37, 81), L = road.length, stop = map.busStops![3], stopAt = road.s[road.x.findIndex((x) => x < stop.x)], cars = kinds.map((kind, i) => ({ kind, hl: VEHICLE_SIZE[kind].length / 2, s: 12 + i * 24, v: 0, stay: kind === 'bus' ? 15 : 0 })); let last = -1;
  const step = (dt: number, light: (k: LaneLink) => SignalColour): void => cars.forEach((c, i) => {
    const next = cars[(i + 1) % cars.length], nose = c.s + c.hl, on = (at: number): number => (((at - nose) % L) + L) % L; let top = 8.4, a = Infinity;
    const keep = (gap: number, v: number, room: number): void => { a = Math.min(a, 1.4 * (1 - (c.v / top) ** 4 - ((room + Math.max(0, 1.3 * c.v + (c.v * (c.v - v)) / 3.35)) / Math.max(0.1, gap)) ** 2)); };
    for (const k of road.links) if (k.link.turn !== 'straight') { const d = Math.min(on(k.from), nose > k.from && c.s - c.hl < k.to ? 0 : Infinity); top = Math.min(top, Math.sqrt(12 + 2.4 * d)); }
    if (cars.length > 1) keep(on(next.s - next.hl), next.v, 2); else keep(1e6, 0, 2);
    for (const k of road.links) { const d = on(k.from), col = light(k.link); if (d < 60 && col !== 'green' && !(col === 'amber' && (c.v * c.v) / 5 > d)) keep(d, 0, 1); }
    if (c.stay > 0) { const d = on(stopAt); if (d < 60) keep(d, 0, 0.5); if (d < 1.5 && c.v < 0.05) { c.stay -= dt; if (c.stay <= 0) c.stay = -60; } } else if (c.stay < 0) { c.stay += dt; if (c.stay >= 0) c.stay = 15; }
    c.v = Math.max(0, c.v + Math.max(-5, a) * dt); c.s = (c.s + c.v * dt) % L;
  });
  return cars.map((c) => ({ kind: c.kind, at: (t, dt, light) => { if (dt && t !== last) { last = t; step(dt, light); } const p = road.pose(c.s); return p; } }));
};
/** Walks up and down a line. */
const stroll = (ax: number, az: number, bx: number, bz: number, v = 1.3): Person => { const l = Math.hypot(bx - ax, bz - az), h = Math.atan2(bx - ax, az - bz); return { at: (t) => { const d = (v * t) % (2 * l), f = (d < l ? d : 2 * l - d) / l; return { x: ax + (bx - ax) * f, z: az + (bz - az) * f, heading: d < l ? h : h + Math.PI }; } }; };
const stand = (x: number, z: number, anim: PedAnim = 'idle', more?: Partial<Ped>): Person => ({ anim, more, at: () => ({ x, z, heading: 0 }) });

const soak = (puppets: Puppet[], seconds: number, more: Partial<SoakOptions> & { cast?: Person[]; lights?: Light } = {}): Promise<SoakReport> => { const { cast = [], lights, ...o } = more; return runSoak({ map, minutes: seconds / 60, cab: 'parked', at: 'station', traffic: traffic(puppets, lights), people: people(cast), ...o }); };
/** What was reported, and nothing else. */
const wrong = (r: SoakReport): Partial<Record<What, number>> => Object.fromEntries(Object.entries(r.count).filter(([, n]) => n));
const one = (r: SoakReport, what: What): Fault => { const f = r.faults.filter((q) => q.what === what); expect(f.length, what).toBe(1); return f[0]; };

// Streets of the test map. The cab is parked on Great Tanner Street, out of sight of all of these.
const EMBANKMENT = new Road(49, 51), WEST = new Road(52, 50), CUTPURSE = new Road(37, 39);

describe('the soak finds nothing wrong with good drivers', () => {
  it('watches a block full of traffic with lights, a bus stop and people for a minute and a half', async () => {
    const r = await soak(goodDrivers(['car', 'bus', 'car', 'van', 'cycle', 'cab', 'lorry']), 90, { cast: [stroll(-130, -41.6, -70, -41.6), stroll(-48.6, 85, -61.4, 85), stand(-100, -41, 'talk'), stand(-90, -41.6, 'smoke')] });
    expect(r.faults.map((f) => `${f.what}: ${f.note}`)).toEqual([]); expect(wrong(r)).toEqual({});
    // It knows why they stood still: the light, the bus at its stop, and the start and stop of queues. Nothing is left over.
    const { why } = r.still, all = Object.values(why).reduce((a, b) => a + b, 0); expect(why.red).toBeGreaterThan(8); expect(why['bus stop']).toBeGreaterThan(15); expect(why.none / all).toBeLessThan(0.03); expect(r.still.longest.worst).toBeGreaterThan(8); expect(r.still.longest.worst).toBeLessThan(60);
    expect(r.motion.hardest).toBeLessThan(5.2); expect(r.flow.moving).toBeGreaterThan(3); expect(r.flow.junctions.find((j) => j.name === 'Great Tanner Street / Saffron Road')!.perMinute).toBeCloseTo(4 / 1.5, 1); // four of them get that far
    expect(r.people.crossing).toBeGreaterThan(0.1); expect(r.people.road + r.people.corner).toBe(0); expect(r.census[0].kinds).toMatchObject({ bus: 1, car: 2 }); expect(r.census[0].vehicles).toBe(7);
    expect(formatReport(r)).toContain('NOTHING WRONG'); expect(lineOf(r)).toContain('Tanner Cross');
  });
  it('leaves alone what is allowed', async () => {
    const lane = new Road(16, 20, 24), at = (t: number): number => 164.15 - t * 5.5; // the front bumper is at the stop line at `t`; green until 18, amber until 21
    const r = await soak([
      steady('car', lane, at(16), 5.5), { ...steady('car', lane, at(19.5), 5.5), more: { width: 1.7 } }, // through on green, then on amber
      steady('cab', new Road(19), 5, 5), { kind: 'car', at: (t) => EMBANKMENT.pose(10 + 5 * t, 5 * Math.max(0, Math.min(1, (t - 3) / 1.5, (7 - t) / 1.5))) }, // a cab in a bus lane, and a quick overtake over the middle
      { kind: 'ambulance', more: { siren: true }, at: (t) => { const p = CUTPURSE.pose(140 - 13 * t); return { ...p, heading: p.heading + Math.PI }; } }, // blue lights: too fast and on the wrong side
    ], 9);
    expect(r.faults.map((f) => `${f.what}: ${f.kinds} ${f.note}`)).toEqual([]);
  });
  it('does not judge a turn before it is made', async () => {
    // Straight on is for taxis only. The car noses over the line, waits, and turns right, which it may. Once it is watched to the end, once we stop while it is still waiting.
    const right = new Road(11, 78), at = (t: number): Pose => right.pose(60 + pullUp(5, 2.6, t) + 0.4 * Math.max(0, t - 8) ** 2); for (const seconds of [7, 14]) expect(wrong(await soak([{ kind: 'car', at }], seconds))).toEqual({});
    expect(wrong(await soak([steady('car', new Road(11, 12), 60, 5)], 9))).toEqual({ 'no-entry': 1 });
  });
  it('knows that a bridge is not the road below it', async () => {
    const over: Puppet = { kind: 'bus', at: (t) => ({ x: 55, y: map.terrain(55, 40) + 5.6, z: 36 + 0.3 * t, heading: Math.PI }) }, under = steady('lorry', new Road(39), 95, 0.5), r = await soak([over, under], 12); expect(r.count.overlap).toBe(0);
    const same = await soak([{ kind: 'bus', at: (t) => ({ x: 55, z: 36 + 0.3 * t, y: map.terrain(55, 40), heading: Math.PI }) }, under], 12); expect(same.count.overlap).toBe(1);
  });
});
const SAFFRON = new Road(82, 84);

describe('the soak catches', () => {
  it('one vehicle driving through another', async () => {
    const r = await soak([steady('car', EMBANKMENT, 30, 4), steady('van', EMBANKMENT, 5, 7)], 14), f = one(r, 'overlap'); expect(wrong(r)).toEqual({ overlap: 1 });
    // 25 m behind, 3 m/s faster, 4.8 m between middles when they are 5 cm deep: from 6.73 s to 9.93 s, and half way through the whole width deep.
    expect(f.at).toBeCloseTo((25 - 4.8) / 3, 1); expect(f.lasted).toBeCloseTo(9.6 / 3, 1); expect(Math.abs(f.ticks - 192)).toBeLessThan(3); expect(f.size).toBeCloseTo((1.8 + 2) / 2, 1); expect(f).toMatchObject({ ids: [1, 2], kinds: ['car', 'van'], place: 'Lantern Embankment' }); expect(f.note).toContain('nose to tail');
    expect(f.replay).toContain('node dev/watch.mjs --map grid --seed 1 --at 105,-55.55 --heading 90 --cab parked'); expect(f.replay).toContain('--run 4 ');
  });
  it('a teleport, a snap round, sliding, reversing at speed and an impossible stop', async () => {
    const far = new Road(47, 49, 51), r = await soak([
      { kind: 'car', at: (t) => ({ ...far.pose(5 + 5 * t + (t > 5 ? 3 : 0)), speed: 5 }) },
      { kind: 'van', at: (t) => { const p = WEST.pose(8 + 5 * t); return { ...p, heading: p.heading + (t > 5 ? 0.3 : 0) }; } },
      { kind: 'suv', at: (t) => { const p = CUTPURSE.pose(5 + 5 * t); return { ...p, heading: p.heading + 1 }; } },
      { kind: 'cab', at: (t) => new Road(65).pose(60 - 4 * t) },
      { kind: 'luton', at: (t) => { const u = Math.max(0, t - 5); return SAFFRON.pose(5 + 10 * Math.min(t, 5) + (u < 0.5 ? 10 * u - 10 * u * u : 2.5)); } },
    ], 10);
    expect(wrong(r)).toEqual({ jump: 1, snap: 1, sideways: 1, backwards: 1, brake: 1 }); expect(one(r, 'jump').size).toBeCloseTo(3, 1); expect(one(r, 'jump').kinds).toEqual(['car']); expect(one(r, 'snap').size).toBeCloseTo(0.3, 2);
    expect(one(r, 'sideways')).toMatchObject({ kinds: ['suv'] }); expect(one(r, 'backwards').size).toBeCloseTo(4, 1); expect(one(r, 'brake').size).toBeCloseTo(20, 0); expect(r.motion.hardest).toBeCloseTo(20, 0);
  });
  it('nervous feet', async () => {
    const r = await soak([{ kind: 'car', at: (t) => EMBANKMENT.pose(5 + 5 * t - (0.5 / 9.4) * Math.cos(9.4 * t)) }, steady('car', WEST, 5, 5)], 12); // 1.5 pushes a second
    expect(wrong(r)).toEqual({}); expect(r.motion.quickFlips).toBeGreaterThan(30); expect(r.motion.quickFlips).toBeLessThan(38);
  });
  it('a car going through red, and someone who cannot wait for green', async () => {
    const lane = new Road(16, 20, 24), at = (t: number): number => 164.15 - t * 5.5, r = await soak([steady('car', lane, at(28), 5.5)], 34); // red from 21 to 38
    expect(wrong(r)).toEqual({ red: 1 }); const f = one(r, 'red'); expect(f.size).toBeCloseTo(7, 0); expect(f.at).toBeCloseTo(28, 0); expect(f.kinds).toEqual(['car']); expect(f.note).toContain('going straight from Great Tanner Street'); expect(r.faults[0].score).toBeGreaterThan(40);
    const e = await soak([{ kind: 'moped', at: (t) => lane.pose(164.6 + Math.max(0, t - 39) * 5) }], 44); expect(wrong(e)).toMatchObject({ early: 1 }); expect(e.byKind.early).toEqual({ moped: 1 });
    const w = await soak([{ kind: 'moped', at: (t) => { const u = Math.max(0, Math.min(1, (t - 26) / 2)); return lane.pose(164.55 + 2 * u * u * (3 - 2 * u) + 6 * Math.max(0, t - 41)); } }], 46); expect(wrong(w)).toEqual({ 'over-line': 1 }); expect(one(w, 'over-line').note).toContain('then waited for green'); // creeps two metres over and stops
  });
  it('cars where cars may not be', async () => {
    const r = await soak([steady('car', new Road(23, 27), 30, 6), steady('car', new Road(11, 12), 60, 5), steady('car', new Road(40), 4, 14), { kind: 'van', at: (t) => { const p = EMBANKMENT.pose(90 - 6 * t); return { ...p, heading: p.heading + Math.PI }; } }], 11);
    expect(wrong(r)).toEqual({ 'bus-lane': 1, 'no-entry': 1, 'wrong-side': 1, speeding: 1 }); expect(one(r, 'speeding').size).toBeCloseTo(14 / 8.94, 2); expect(one(r, 'bus-lane').kinds).toEqual(['car']); expect(one(r, 'no-entry').lasted).toBeGreaterThan(5); expect(one(r, 'wrong-side')).toMatchObject({ kinds: ['van'], place: 'Lantern Embankment' }); expect(one(r, 'wrong-side').size).toBeGreaterThan(8);
  });
  it('cars on the pavement and through walls', async () => {
    const wall = map.solidsNear(-10, 85, 30).find((s) => s.kind === 'building')!, x0 = wall.minX - 1, r = await soak([{ kind: 'car', at: (t) => ({ x: x0 + 0.5 * t, z: 85, heading: Math.PI / 2 }) }, steady('van', EMBANKMENT, 60, 2, -3.6)], 8); // half a metre a second into a building; two wheels up the kerb and then some
    expect(wrong(r)).toMatchObject({ solid: 1, pavement: 2 }); expect(one(r, 'solid')).toMatchObject({ kinds: ['car'] }); expect(one(r, 'solid').size).toBeCloseTo(VEHICLE_SIZE.car.length / 2 + 3, 0); expect(one(r, 'solid').note).toContain('into a building'); expect(r.byKind.pavement).toEqual({ car: 1, van: 1 });
  });
  it('a car that stops for ever, and charges it for the one behind', async () => {
    const halt = (kind: VehicleKind, s: number, more?: Puppet['more']): Puppet => ({ kind, more, at: (t) => CUTPURSE.pose(s + pullUp(5, 7, t)) }), r = await soak([halt('car', 8, { why: 'daydreaming', wait: 3 }), halt('van', 1)], 80), f = one(r, 'stuck');
    expect(wrong(r)).toEqual({ stuck: 1 }); expect(f.ids).toEqual([1]); expect(f.size).toBeGreaterThan(69); expect(f.size).toBeLessThan(73); expect(f.at).toBeCloseTo(9, 0); expect(f.note).toContain('nothing in front; 1 waiting behind it'); expect(f.debug[0]).toEqual({ why: 'daydreaming', wait: 3 });
    expect(r.still).toMatchObject({ unexplained20: 1, unexplained60: 1, over60: 2 }); expect(r.still.why.queue).toBeGreaterThan(68);
  });
  it('who holds up whom when the cab is in the queue', async () => {
    // A van is parked in the road, the cab stops behind it, and a car behind the cab. If the cab is only standing there, it is the cab's doing; if it wants to get on, the van's.
    const puppets = [{ kind: 'van', at: () => EMBANKMENT.pose(150) }, { kind: 'car', at: () => EMBANKMENT.pose(133) }] satisfies Puppet[], at = { ...EMBANKMENT.pose(142) }, there = await soak(puppets, 30, { at }), stuck = await soak(puppets, 30, { at, drive: () => ({ ...NO_INPUT, brake: 1 }) });
    expect(there.still.why.cab).toBeGreaterThan(25); expect(there.still.heldByCab.vehicles).toBe(1); expect(one(there, 'stuck').note).not.toContain('waiting behind it');
    expect(stuck.still.why.cab).toBe(0); expect(stuck.still.why.queue).toBeGreaterThan(25); expect(one(stuck, 'stuck').ids).toEqual([1]); expect(one(stuck, 'stuck').note).toContain('2 waiting behind it');
  });
  it('a light that never changes, once nobody would believe it any more', async () => {
    const r = await soak([{ kind: 'car', at: () => new Road(20).pose(74) }], 180, { lights: () => 'red' }); expect(wrong(r)).toEqual({ stuck: 1 }); expect(one(r, 'stuck').note).toContain('red for 1'); expect(r.still.why.none).toBe(0);
  });
  it('two waiting for each other, and one sitting in the middle of a junction', async () => {
    const r = await soak([{ kind: 'car', at: () => EMBANKMENT.pose(40) }, { kind: 'suv', at: () => { const p = EMBANKMENT.pose(46); return { ...p, heading: p.heading + Math.PI }; } }, { kind: 'bus', at: (t) => SAFFRON.pose(44 + pullUp(5, 7, t) + 0.5 * Math.max(0, t - 26) ** 2) }], 32);
    expect(wrong(r)).toEqual({ ring: 1, 'wrong-side': 1, boxed: 1 }); expect(one(r, 'ring').ids).toEqual([1, 2]); expect(one(r, 'boxed')).toMatchObject({ kinds: ['bus'], place: 'Saffron Road / Drovers Lane' }); expect(one(r, 'boxed').size).toBeGreaterThan(17); expect(one(r, 'boxed').size).toBeLessThan(19);
  });
  it('who hit whom: them, the cab, or nobody\'s fault but the cab\'s', async () => {
    const mid = { x: 0, z: 217.5, heading: Math.PI / 2 }, r = await soak([steady('car', EMBANKMENT, 10, 6)], 22, { at: mid }); expect(wrong(r)).toEqual({ 'into-cab': 1 }); expect(one(r, 'into-cab').at).toBeCloseTo((139.8 - 10 - 2.43 - 2.15) / 6, 0);
    const go: CabInput = { ...NO_INPUT, throttle: 1 }, ram = await soak([{ kind: 'van', at: () => EMBANKMENT.pose(165) }], 8, { at: mid, drive: () => go }); expect(wrong(ram)).toEqual({ 'cab-into': 1 });
    const jump = (w: SimWorld): CabInput => { if (w.tick === 300) w.placeCab(-40, 217.5, Math.PI / 2); return NO_INPUT; }, cut = await soak([steady('car', EMBANKMENT, 41, 10)], 8, { at: { ...mid, z: 222.5 }, drive: jump }); expect(wrong(cut)).toEqual({ 'cut-up': 1 }); expect(cut.faults[0].score).toBeLessThan(10);
  });
  it('people in walls, under wheels, in the cab, jumping and waiting for ever', async () => {
    const wall = map.solidsNear(0, 0, 60).find((s) => s.kind === 'building' && s.maxX - s.minX > 20 && s.maxZ - s.minZ > 20)!, car = steady('car', EMBANKMENT, 10, 5), r = await soak([{ kind: 'car', at: (t, dt, l) => (t < 30 ? car.at(t, dt, l) : null) }], 100, { cast: [
      stand((wall.minX + wall.maxX) / 2, wall.minZ + 4), stand(-90, 217.6), stand(105, -55.5), { at: (t) => ({ x: -100 + (t > 5 ? 2 : 0), z: -41.6, heading: 0, speed: 0 }) }, stand(-60.9, -42.6, 'wait'), stand(-90, -41.6, 'talk'), stroll(-130, 219, -110, 219),
    ] });
    expect(wrong(r)).toEqual({ 'in-wall': 1, 'in-vehicle': 1, 'in-cab': 1, step: 1, waits: 1 }); expect(one(r, 'in-wall').ids).toEqual([1]); expect(one(r, 'in-wall').size).toBeCloseTo(4, 0); expect(one(r, 'in-vehicle')).toMatchObject({ ids: [2, 1], kinds: ['person', 'car'] }); expect(one(r, 'in-vehicle').lasted).toBeCloseTo(4.3 / 5, 0);
    expect(one(r, 'in-cab').ids).toEqual([3]); expect(one(r, 'step').size).toBeCloseTo(2, 1); expect(one(r, 'step').ids).toEqual([4]); expect(one(r, 'waits')).toMatchObject({ ids: [5] }); expect(r.people.road + r.people.corner).toBeCloseTo(3 / 7, 2); expect(r.people.along).toBeGreaterThan(0.1);
  });
  it('things that pop up or vanish in plain sight, and not what happens round the corner', async () => {
    const from = (a: number, b: number, p: Puppet): Puppet => ({ ...p, at: (t, dt, l) => (t > a && t < b ? p.at(t, dt, l) : null) }), some = (a: number, b: number, x: number, z: number): Person => ({ at: (t) => (t > a && t < b ? { x, z, heading: 0 } : null) });
    const r = await soak([from(3, 6, { kind: 'van', at: () => ({ x: 45, z: -51.7, heading: Math.PI / 2 }) }), from(3, 6, { kind: 'car', at: () => ({ x: 85, z: 38, heading: Math.PI / 2 }) }), from(3, 6, { kind: 'car', at: () => ({ x: -120, z: 217.5, heading: Math.PI / 2 }) })], 9, { cast: [some(3, 99, 125, -58.2), some(-1, 6, 85, -58.2), some(3, 99, 105, -57.4), some(3, 99, 130, -59.6), some(3, 99, 140.5, 0)] });
    expect(wrong(r)).toEqual({ 'pop-in': 1, 'pop-out': 1, 'ped-in': 1, 'ped-out': 1 }); expect(one(r, 'pop-in')).toMatchObject({ ids: [1], kinds: ['van'] }); expect(one(r, 'pop-in').size).toBeCloseTo(60, 0); expect(one(r, 'pop-in').note).toMatch(/^60 m from the cab, 176 degrees to the right, behind it/); expect(one(r, 'ped-in').note).toMatch(/^20 m from the cab, straight ahead/);
    expect(r.going).toMatchObject({ unseenVehicles: 2, unseenPeople: 1, boarded: 1, atDoors: 1 });
  });
  it('how fast a queue gets away, and when it is not the queue\'s fault', async () => {
    // Eight cars at a red light. On green each starts 1.2 s after the one in front, 2 m/s2 up to 8 m/s: one over the line every 2 s.
    const lane = new Road(26, 22), line = lane.links[0].from, lights: Light = (_, __, t) => (t < 10 ? 'red' : 'green'), queue = (late: number): Puppet[] => Array.from({ length: 8 }, (_, i) => ({ kind: 'car', at: (t) => { const u = Math.max(0, t - 11 - late - i * 1.19); return lane.pose(line - 3.15 - i * 6.5 + (u < 4 ? u * u : 16 + 8 * (u - 4))); } }));
    const r = await soak(queue(0), 30, { lights }), arm = r.flow.arms.find((a) => a.lane === 26)!; expect(wrong(r)).toEqual({}); expect(arm.greens).toBe(1); expect(arm.over).toBe(8); expect(arm.queue).toBeGreaterThan(0.43); expect(arm.queue).toBeLessThan(0.52); expect(arm.away).toBeCloseTo(2, 0); expect(arm.held).toBe(0); expect(arm.name).toBe('Great Tanner Street westbound lane 2'); expect(r.flow.rolling).toBeGreaterThan(0.45); expect(r.flow.rolling).toBeLessThan(0.55);
    const van: Puppet = { kind: 'van', at: (t) => lane.pose(line + 14 + 9 * Math.max(0, t - 20)) }, full = (await soak([...queue(10), van], 40, { lights })).flow.arms.find((a) => a.lane === 26)!; // the way out is full for 10 s
    expect(full.queue).toBeLessThan(0.33); expect(full.held).toBeGreaterThan(0.3); expect(full.free).toBeGreaterThan(0.43); expect(full.free).toBeLessThan(0.56);
  });
});

describe('the tools of the soak', () => {
  it('agree with an independent check about boxes', () => {
    // Separating axes, worked out from the corners; and, apart from that, whether any corner is inside or any two sides cross.
    type Box = [number, number, number, number, number]; const rng = createRng(5), corners = ([x, z, h, l, w]: Box): [number, number][] => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [x + Math.sin(h) * l * a + Math.cos(h) * w * b, z - Math.cos(h) * l * a + Math.sin(h) * w * b]);
    const sat = (a: Box, b: Box): number => Math.max(...[a[2], a[2] + Math.PI / 2, b[2], b[2] + Math.PI / 2].map((h) => { const on = (p: [number, number][]): number[] => p.map(([x, z]) => x * Math.sin(h) - z * Math.cos(h)), p = on(corners(a)), q = on(corners(b)); return Math.max(Math.min(...q) - Math.max(...p), Math.min(...p) - Math.max(...q)); }));
    const cross = (a: Box, b: Box): boolean => { const p = corners(a), q = corners(b), side = (o: number[], d: number[], c: number[]): number => (d[0] - o[0]) * (c[1] - o[1]) - (d[1] - o[1]) * (c[0] - o[0]); if (inRing(p.flat(), q[0][0], q[0][1]) || inRing(q.flat(), p[0][0], p[0][1])) return true; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const [s, t, u, v] = [p[i], p[(i + 1) % 4], q[k], q[(k + 1) % 4]]; if (side(s, t, u) * side(s, t, v) < 0 && side(u, v, s) * side(u, v, t) < 0) return true; } return false; };
    let touching = 0; for (let i = 0; i < 2500; i++) {
      const box = (): Box => [rng.range(-4, 4), rng.range(-4, 4), rng.range(-7, 7), rng.range(0.9, 5.6), rng.range(0.3, 1.3)], a = box(), b = box(), gap = boxGap(...a, ...b); expect(gap).toBeCloseTo(sat(a, b), 9); if (Math.abs(gap) > 1e-6) expect(gap < 0).toBe(cross(a, b)); if (gap < 0) touching++;
    }
    expect(touching).toBeGreaterThan(600); expect(touching).toBeLessThan(2200);
  });
  it('see round corners exactly as well as someone feeling their way along the line', () => {
    const rng = createRng(9), y = 11.5; let clear = 0; for (let i = 0; i < 150; i++) {
      const [ax, az, bx, bz] = [rng.range(-230, 230), rng.range(-215, 215), rng.range(-230, 230), rng.range(-215, 215)], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25), solids = map.solidsNear((ax + bx) / 2, (az + bz) / 2, Math.hypot(bx - ax, bz - az) / 2 + 1).filter((s) => (s.kind === 'building' || s.kind === 'wall') && s.minY < y && s.maxY > y); let inside = 0, out = true;
      for (let k = 0; k <= n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n; if (solids.some((s) => inRing(s.ring, x, z))) { inside++; if (k === 0 || k === n) out = false; } } if (!out) continue; // both ends in the open
      const sees = inSight(map, ax, y, az, bx, y, bz); if (sees) clear++; if (inside > 1) expect(sees, `${ax},${az} to ${bx},${bz}`).toBe(false); if (sees) expect(inside).toBe(0);
    }
    expect(clear).toBeGreaterThan(5);
  });
  it('find every lane and link from a position and a heading alone', () => {
    const roads = new Roads(map), f = { s: 0, lat: 0, off: 0, seg: 0, h: 0, y: 0 }, miss: string[] = [];
    for (const l of g.lanes) { const m = Math.floor(l.pts.length / 6) * 3, [x, y, z] = [l.pts[m], l.pts[m + 1], l.pts[m + 2]], h = Math.atan2(l.pts[m + 3] - x, z - l.pts[m + 5]), w = roads.locate(x + 0.3, y, z - 0.3, h + 0.1, f); if (w?.lane !== l) miss.push(`lane ${l.id}`); expect(roads.wrongSide(x, y, z, h)).toBe(false); if (g.edges[l.edge].width > 5.9) expect(roads.wrongSide(x, y, z, h + Math.PI), `lane ${l.id}`).toBe(true); }
    for (const k of g.links) { const m = Math.floor(k.pts.length / 6) * 3, [x, y, z] = [k.pts[m], k.pts[m + 1], k.pts[m + 2]], h = Math.atan2(k.pts[m + 3] - k.pts[m - 3], k.pts[m - 1] - k.pts[m + 5]), w = roads.locate(x, y, z, h, f), same = w?.link && Math.hypot(w.link.pts[m] - x, w.link.pts[m + 2] - z) < 1.6 && Math.abs(wrapAngle(f.h - h)) < 0.4; if (!same) miss.push(`link ${k.id}`); }
    expect(miss).toEqual([]);
  });
  it('tell two runs apart to the last bit', async () => {
    const run = (nudge: number): Promise<SoakReport> => soak([steady('car', EMBANKMENT, 5, 5), { kind: 'van', at: (t) => WEST.pose(5 + 5 * t + (t > 3.5 ? nudge : 0)) }], 6, { snapshots: true, cast: [stroll(-130, -41.6, -70, -41.6)] }), [a, b, c] = [await run(0), await run(0), await run(1e-12)];
    expect(a.snapshots!.length).toBe(6); expect(compareRuns(a.snapshots!, b.snapshots!)).toBeNull(); expect(compareRuns(a.snapshots!, c.snapshots!)).toMatchObject({ tick: 240 }); expect(compareRuns(a.snapshots!, c.snapshots!)!.what).toMatch(/^vehicle #2 at/);
  });
  it('have a chauffeur who gets about and keeps the rules, and a menace who does not', async () => {
    const record = async (cab: 'route' | 'menace', seconds: number): Promise<{ poses: Pose[]; trips: number; hits: number; kerb: number; red: number; top: number }> => {
      const rig = await setUp({ map, seed: 4, cab, at: 'station', traffic: traffic([]), people: people([]) }), out = { poses: [] as Pose[], trips: 0, hits: 0, kerb: 0, red: 0, top: 0 }; rig.world.on('collision', (e) => void (e.with === 'solid' && out.hits++)); rig.world.on('redLight', () => void out.red++);
      for (let i = 0; i < seconds * 60; i++) { rig.world.step(rig.drive()); const { x, y, z, heading, speed, surface, edge } = rig.world.cab; out.poses.push({ x, y, z, heading, speed }); if (surface === 5) out.kerb++; if (edge >= 0) out.top = Math.max(out.top, speed / (g.edges[edge].limitMph * 0.447)); } out.trips = rig.log!.trips; return out;
    };
    const good = await record('route', 66), bad = await record('menace', 45); expect(good).toMatchObject({ trips: 1, hits: 0, red: 0 }); expect(good.kerb).toBeLessThan(30); expect(good.top).toBeLessThan(1.15); // a front wheel may clip a corner
    expect(bad.kerb).toBeGreaterThan(60); expect(bad.top).toBeGreaterThan(1.3);
    // The good drive is played back as a vehicle in the traffic, so that the soak judges its own driver.
    const r = await soak([{ kind: 'cab', at: (t) => good.poses[Math.max(0, Math.round(t * 60) - 1)] }], 66, { at: { x: -190, z: 100, heading: 0 }, settle: 1e6 }); expect(r.faults.map((f) => `${f.what} at ${f.at}: ${f.note}`)).toEqual([]);
  });
});
