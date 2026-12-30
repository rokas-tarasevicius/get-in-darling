import { describe, expect, it } from 'vitest';
import { NO_INPUT, forwardX, forwardZ, wrapAngle, type Ped, type PeopleSystem, type SimMap, type SimWorld, type Vehicle, type WeatherPreset } from '../../src/contracts';
import { createDriver, type Driver, type DriverOptions } from '../../src/sim/driver';
import { createRng } from '../../src/sim/rng';
import { createSimWorld, type WorldOptions } from '../../src/sim/world';
import { gridMap } from '../fixtures/gridMap';

const map = gridMap(), MPH = 0.44704, DEG = 180 / Math.PI, EAST = Math.PI / 2, WEST = -Math.PI / 2;
type Place = (typeof map.places)[number];
const setUp = (o: Partial<WorldOptions> & { cab: { x: number; z: number; heading: number } }, d: DriverOptions = {}): { w: SimWorld; d: Driver } => { const w = createSimWorld({ map, ...o }); return { w, d: createDriver(w, d) }; };

/** Drives until it arrives or time is up, counting what a passenger would complain about. `each` runs after every tick. */
const ride = (w: SimWorld, d: Driver, most: number, each?: (t: number) => void) => {
  const r = { seconds: 0, metres: 0, top: 0, comfort: 0, walls: 0, vehicles: 0, reds: 0 }, off = [w.on('collision', (e) => { if (e.with === 'solid') r.walls++; else if (e.with !== 'kerb') r.vehicles++; }), w.on('redLight', () => r.reds++)]; let n = 0;
  for (; n < most * 60 && d.status !== 'arrived'; n++) { w.step(d.drive()); r.metres += Math.abs(w.cab.speed) / 60; r.top = Math.max(r.top, w.cab.speed); r.comfort += w.cab.comfort; each?.(n / 60); }
  off.forEach((stop) => stop()); r.seconds = n / 60; r.comfort /= n; return r;
};
/** How far off a stop the cab is: along the kerb, out from it, and degrees askew. */
const miss = (w: SimWorld, s: { x: number; z: number; heading: number }) => { const dx = w.cab.x - s.x, dz = w.cab.z - s.z, fx = forwardX(s.heading), fz = forwardZ(s.heading); return { along: Math.abs(dx * fx + dz * fz), side: Math.abs(-dx * fz + dz * fx), askew: Math.abs(wrapAngle(w.cab.heading - s.heading)) * DEG }; };
const clean = { walls: 0, vehicles: 0, reds: 0 };
const pairs = (seed: number, n: number): [Place, Place][] => { const r = createRng(seed), from = map.places.filter((p) => p.id !== 'bridge'); return Array.from({ length: n }, () => { const a = r.pick(from); let b = a; while (b === a) b = r.pick(map.places); return [a, b]; }); }; // you cannot be put down on the bridge: `placeCab` has no height
const straight = (x0: number, z0: number, x1: number, z1: number): Float32Array => Float32Array.from(Array.from({ length: 41 }, (_, i) => [x0 + ((x1 - x0) * i) / 40, map.terrain(x0, z0), z0 + ((z1 - z0) * i) / 40]).flat());
/** Clear air between the cab and a vehicle pointing roughly the same way or the opposite way. */
const air = (w: SimWorld, v: Vehicle): number => { const c = w.cab, dx = v.x - c.x, dz = v.z - c.z, fx = forwardX(c.heading), fz = forwardZ(c.heading); return Math.max(Math.abs(dx * fx + dz * fz) - 2.44 - v.length / 2, Math.abs(-dx * fz + dz * fx) - 0.945 - v.width / 2); };

describe('getting there', () => {
  it('drives a dozen routes without touching anything or running a light, and pulls in neatly', () => {
    let metres = 0, seconds = 0;
    for (const [a, b] of pairs(7, 12)) {
      const { w, d } = setUp({ cab: a.stop }); expect(d.goTo(b)).toBe(true); const left = d.remaining, r = ride(w, d, 240), m = miss(w, b.stop), name = `${a.id} to ${b.id}`;
      expect(d.status, name).toBe('arrived'); expect(r, name).toMatchObject(clean); expect(m.along, name).toBeLessThan(0.6); expect(m.side, name).toBeLessThan(0.3); expect(m.askew, name).toBeLessThan(4);
      expect(d.remaining).toBe(0); expect(Math.abs(r.metres - left), name).toBeLessThan(12 + left * 0.06); expect(r.top / MPH, name).toBeLessThan(35); metres += r.metres; seconds += r.seconds;
    }
    expect(metres / seconds / MPH).toBeGreaterThan(14); expect(metres / seconds / MPH).toBeLessThan(25);
  });
  it('gets there quicker the more of a hurry it is in, and the passenger notices', () => {
    const time = [0, 0, 0], comfort = [0, 0, 0];
    for (const [a, b] of [['station', 'museum'], ['theatre', 'pub']]) [0, 0.5, 1].forEach((hurry, i) => { const { w, d } = setUp({ cab: map.place(a).stop }, { hurry, signals: false }); d.goTo(map.place(b)); const r = ride(w, d, 200); expect(d.status).toBe('arrived'); expect(r.walls).toBe(0); time[i] += r.seconds; comfort[i] += r.comfort / 2; });
    expect(time[1]).toBeLessThan(time[0] * 0.88); expect(time[2]).toBeLessThan(time[1] * 0.75); expect(comfort[0]).toBeGreaterThan(0.95); expect(comfort[1]).toBeGreaterThan(0.85); expect(comfort[2]).toBeLessThan(comfort[1]);
  });
  it('copes with rain and snow, even flat out', () => {
    for (const [weather, hurry, a, b] of [['rain', 0.5, 'pub', 'bridge'], ['rain', 1, 'hut', 'hill'], ['snow', 0.5, 'theatre', 'park'], ['snow', 1, 'garage', 'hotel'], ['storm', 1, 'rank', 'garage']] as [WeatherPreset, number, string, string][]) {
      const { w, d } = setUp({ cab: map.place(a).stop, weather }, { hurry }); d.goTo(map.place(b)); const r = ride(w, d, 240), m = miss(w, map.place(b).stop), name = `${weather}, hurry ${hurry}`; expect(d.status, name).toBe('arrived'); expect(r, name).toMatchObject(clean); expect(m.along, name).toBeLessThan(1); expect(m.side, name).toBeLessThan(0.5);
    }
  });
  it('follows a route it is given, and stops at the kerb where it ends', () => { const a = map.place('station').stop, r = map.graph.route({ edge: a.edge, t: a.t }, { edge: map.place('hospital').stop.edge, t: 60 }, 'cab', { heading: a.heading })!, { w, d } = setUp({ cab: a }); d.follow(r); expect(d.route).toBe(r); expect(ride(w, d, 200)).toMatchObject(clean); expect(d.status).toBe('arrived'); const e = map.graph.nearestEdge(w.cab.x, w.cab.z)!; expect(e.edge).toBe(r.steps[r.steps.length - 1].edge); expect(map.graph.edges[e.edge].width / 2 - e.dist).toBeCloseTo(1.25, 0); });
  it('pulls up on the side of the road it was asked for', () => { for (const side of [-1, 1]) { const { w, d } = setUp({ cab: map.place('hut').stop }); expect(d.goTo({ x: 190, z: 220 + side * 9 })).toBe(true); ride(w, d, 200); expect(d.status).toBe('arrived'); expect(Math.sign(w.cab.z - 220)).toBe(side); expect(Math.abs(w.cab.z - 220)).toBeCloseTo(3.75, 0); expect(Math.cos(w.cab.heading - (side < 0 ? EAST : WEST))).toBeGreaterThan(0.99); } });
  it('says so when there is no way there', () => { const cut: SimMap = { ...map, graph: { ...map.graph, route: () => null } }, w = createSimWorld({ map: cut }), d = createDriver(w); expect(d.goTo(map.place('pub'))).toBe(false); expect(d.status).toBe('idle'); });
  it('can be told to forget it, and holds the cab still', () => { const { w, d } = setUp({ cab: map.place('hut').stop }); d.goTo(map.place('hotel')); for (let i = 0; i < 400; i++) w.step(d.drive()); expect(w.cab.speed).toBeGreaterThan(5); d.cancel(); expect(d.route).toBeNull(); for (let i = 0; i < 300; i++) w.step(d.drive()); expect(d.status).toBe('idle'); expect(Math.abs(w.cab.speed)).toBeLessThan(0.05); });
  it('indicates before it turns and before it pulls in', () => {
    const { w, d } = setUp({ cab: map.place('hut').stop }), lit: { left: number; lamp: number }[] = []; d.goTo(map.place('theatre')); const turns = d.route!.turns.filter((t) => t.turn === 'left' || t.turn === 'right'), whole = d.route!.length; expect(turns.length).toBeGreaterThan(1);
    ride(w, d, 200, () => lit.push({ left: d.remaining, lamp: w.cab.indicator })); for (const t of turns) { const near = lit.filter((q) => Math.abs(whole - q.left - t.at + 14) < 4); expect(near.length).toBeGreaterThan(0); expect(near.every((q) => q.lamp === (t.turn === 'left' ? -1 : 1)), `${t.turn} onto ${t.onto}`).toBe(true); } expect(lit.filter((q) => q.left < 14 && q.left > 6).every((q) => q.lamp === -1)).toBe(true);
  });
});

describe('turning round and getting out of trouble', () => {
  it('swings round on the spot when the way is behind it', () => { const { w, d } = setUp({ cab: { x: 0, z: 216.3, heading: EAST } }), turns: number[] = []; w.on('savoyTurn', (e) => turns.push(e.seconds)); d.goTo({ x: -40, z: 228 }); let far = 0; const r = ride(w, d, 40, () => { far = Math.max(far, w.cab.x); }); expect(r).toMatchObject(clean); expect(d.status).toBe('arrived'); expect(far).toBeLessThan(5); expect(r.seconds).toBeLessThan(18); });
  it('leaves the dead end without going up it to turn', () => { const { w, d } = setUp({ cab: map.place('garage').stop }); d.goTo(map.place('pub')); let top = Infinity; const r = ride(w, d, 200, (t) => { if (t < 6) top = Math.min(top, w.cab.z); }); expect(r).toMatchObject(clean); expect(d.status).toBe('arrived'); expect(top).toBeGreaterThan(99); });
  it('gets away from a wall somebody has driven it into', () => { const { w, d } = setUp({ cab: { x: -20, z: 216.3, heading: EAST } }); let hit = false; const off = w.on('collision', (e) => { hit ||= e.with === 'solid'; }); for (let i = 0; i < 600 && !hit; i++) w.step({ ...NO_INPUT, throttle: 0.3, steer: 0.5 }); off(); expect(hit).toBe(true); d.goTo(map.place('pub')); expect(ride(w, d, 60)).toMatchObject(clean); expect(d.status).toBe('arrived'); });
  it('shuffles out of a tight space between two parked vans', () => { const { w, d } = setUp({ cab: { x: 0, z: 216.2, heading: EAST } }); w.spawnVehicle({ kind: 'van', x: 7, z: 216.2, heading: EAST }); w.spawnVehicle({ kind: 'van', x: -7.4, z: 216.2, heading: EAST }); d.goTo(map.place('hospital')); const r = ride(w, d, 25); expect(r).toMatchObject(clean); expect(w.cab.x).toBeGreaterThan(40); });
  it('finds its way back after being carried off', () => { const { w, d } = setUp({ cab: map.place('hut').stop }); d.goTo(map.place('hotel')); for (let i = 0; i < 300; i++) w.step(d.drive()); w.placeCab(-145, 100, 0); const r = ride(w, d, 240); expect(r).toMatchObject(clean); expect(d.status).toBe('arrived'); expect(miss(w, map.place('hotel').stop).side).toBeLessThan(0.3); });
});

describe('sharing the road', () => {
  it('waits at a red with its nose behind the line, and is off promptly on green', () => {
    const { w, d } = setUp({ cab: { x: -135, z: -55.1, heading: EAST } }); for (let i = 0; i < 60 * 19; i++) w.step(NO_INPUT); d.goTo(map.place('station')); let stood = 0, line = 0, green = -1, off = -1; const end = map.graph.lanes.find((l) => l.dir === 1 && l.index === 0 && map.graph.edges[l.edge].id === map.graph.nearestEdge(-100, -50)!.edge)!.pts;
    const r = ride(w, d, 60, (t) => { const c = w.signal(0, 0); if (d.status === 'waiting' && c === 'red') { stood++; line = w.cab.x + 2.44; expect(d.why).toBe('red light'); } if (stood && c === 'green' && green < 0) green = t; if (green >= 0 && off < 0 && w.cab.speed > 0.8) off = t; }); expect(r.reds).toBe(0); expect(stood).toBeGreaterThan(60); expect(line).toBeLessThan(end[end.length - 3] + 0.1); expect(line).toBeGreaterThan(end[end.length - 3] - 1.5); expect(off - green).toBeLessThan(1);
  });
  it('waits behind a stopped bus while cars come the other way, then goes round it', () => {
    const { w, d } = setUp({ cab: { x: -40, z: 38, heading: EAST } }), bus = w.spawnVehicle({ kind: 'bus', x: 30, z: 37.6, heading: EAST }); let last = 0, waited = 0, passed = 0, close = 9; d.goTo(map.place('hospital'));
    const r = ride(w, d, 60, (t) => {
      if (Math.round(t * 60) % 300 === 0 && t < 21) last = w.spawnVehicle({ kind: 'car', x: 138, z: 42, heading: WEST, route: straight(138, 42, -50, 42), pace: 9 }); for (const v of w.vehicles) if (v.id !== bus) close = Math.min(close, air(w, v)); const b = w.vehicles.find((v) => v.id === bus)!, gap = b.x - b.length / 2 - w.cab.x - 2.44;
      if (w.cab.speed < 0.1 && gap > 0 && gap < 9) { waited += 1 / 60; expect(gap).toBeGreaterThan(1.5); } if (!passed && w.cab.x > 40) { passed = t; expect(w.vehicles.find((v) => v.id === last)!.x).toBeLessThan(w.cab.x); } if (gap < 0 && w.cab.x < 38) expect(air(w, b)).toBeGreaterThan(0.3);
    }); expect(r).toMatchObject(clean); expect(waited).toBeGreaterThan(5); expect(passed).toBeGreaterThan(20); expect(close).toBeGreaterThan(0.5);
  });
  it('sits behind a slow van where there is no room to pass', () => { const { w, d } = setUp({ cab: { x: -230, z: -140, heading: EAST } }), id = w.spawnVehicle({ kind: 'van', x: -205, z: -140, heading: EAST, route: straight(-205, -140, 225, -140), pace: 4 }), gaps: number[] = []; d.goTo(map.place('hospital')); const r = ride(w, d, 60, (t) => { const v = w.vehicles.find((q) => q.id === id)!; if (t > 15 && w.cab.x < 130) gaps.push(v.x - v.length / 2 - w.cab.x - 2.44); }); expect(r).toMatchObject(clean); expect(Math.min(...gaps)).toBeGreaterThan(2.5); expect(gaps[gaps.length - 1]).toBeLessThan(14); });
  it('gives a cyclist plenty of room', () => { const { w, d } = setUp({ cab: { x: -135, z: 217.5, heading: EAST } }), id = w.spawnVehicle({ kind: 'cycle', x: -105, z: 215.9, heading: EAST, route: straight(-105, 215.9, 220, 215.9), pace: 5 }); let close = 9; d.goTo(map.place('hospital')); const r = ride(w, d, 28, () => { close = Math.min(close, air(w, w.vehicles.find((v) => v.id === id)!)); }); expect(r).toMatchObject(clean); expect(close).toBeGreaterThan(1.2); expect(w.cab.x).toBeGreaterThan(w.vehicles[0].x); });
  it('gives way on a side road until there is a gap', () => { const { w, d } = setUp({ cab: { x: -145, z: 118, heading: 0 } }); let stood = 0; d.goTo(map.place('museum')); const r = ride(w, d, 60, (t) => { const n = Math.round(t * 60); if (n % 130 === 0 && t < 22) w.spawnVehicle({ kind: 'car', x: -65, z: 42, heading: WEST, route: straight(-65, 42, -225, 42), pace: 9 }); for (const v of [...w.vehicles]) if (v.x < -224) w.removeVehicle(v.id); if (d.why === 'giving way' && w.cab.speed < 0.3) stood++; }); expect(r).toMatchObject(clean); expect(stood).toBeGreaterThan(30); expect(d.status).toBe('arrived'); });
  it('hoots at someone asleep at a green light, then goes round', () => { const { w, d } = setUp({ cab: { x: -135, z: -55.1, heading: EAST } }); w.spawnVehicle({ kind: 'car', x: -65.3, z: -55.1, heading: EAST }); for (let i = 0; i < 60 * 19; i++) w.step(NO_INPUT); d.goTo(map.place('station')); let hoots = 0, was = false, early = false; const r = ride(w, d, 60, () => { if (w.cab.horn && !was) { hoots++; if (w.signal(0, 0) !== 'green') early = true; } was = w.cab.horn; }); expect(r).toMatchObject(clean); expect(hoots).toBeGreaterThan(0); expect(early).toBe(false); expect(d.status).toBe('arrived'); });
  it('stops for people, on a zebra and off one', () => {
    const walk = (x: number, z: number, heading: number, from: number): ((h: { readonly time: number }) => PeopleSystem) => (h) => { const p: Ped = { id: 1, x, y: 9, z, heading, speed: 0, anim: 'wait', look: 0, character: '', phase: 0, hailing: false }; return { peds: [p], step: (dt) => { p.y = map.ground(p.x, p.z, map.terrain(p.x, p.z)).y; p.speed = h.time > from && h.time < from + 9 ? 1.3 : 0; p.anim = p.speed ? 'walk' : 'wait'; p.x += forwardX(heading) * p.speed * dt; p.z += forwardZ(heading) * p.speed * dt; }, spawn: () => 0, set: () => {}, remove: () => {}, reset: () => {} }; };
    for (const [cab, person, to, pace] of [[{ x: -52.5, z: 125, heading: 0 }, walk(-61, 85, EAST, 3), 'theatre', 3], [{ x: -125, z: 217.5, heading: EAST }, walk(10, 214, Math.PI, 9), 'hospital', 8]] as const) { const { w, d } = setUp({ cab, people: person }); let near = 99, slow = 99; d.goTo(map.place(to)); const r = ride(w, d, 24, () => { const p = w.peds[0], dx = p.x - w.cab.x, dz = p.z - w.cab.z, a = dx * forwardX(w.cab.heading) + dz * forwardZ(w.cab.heading), b = Math.abs(-dx * forwardZ(w.cab.heading) + dz * forwardX(w.cab.heading)); if (a > 0 && a < 20 && b < 3) slow = Math.min(slow, w.cab.speed); near = Math.min(near, Math.max(Math.abs(a) - 2.44, b - 0.945)); }); expect(r.vehicles + r.walls + r.reds).toBe(0); expect(near).toBeGreaterThan(0.8); expect(slow).toBeLessThan(pace); }
  });
  it('pulls in behind whoever has taken its spot', () => { const s = map.place('hut').stop, { w, d } = setUp({ cab: { x: -120, z: 217.5, heading: EAST } }), id = w.spawnVehicle({ kind: 'car', x: s.x, z: s.z, heading: s.heading }); d.goTo(map.place('hut')); expect(ride(w, d, 60)).toMatchObject(clean); const v = w.vehicles.find((q) => q.id === id)!; expect(d.status).toBe('arrived'); expect(miss(w, s).side).toBeLessThan(0.4); expect(Math.abs(w.cab.x - v.x)).toBeLessThan(14); expect(air(w, v)).toBeGreaterThan(0.8); });
});

describe('as a machine', () => {
  it('drives exactly the same way twice', () => { const go = (): number[] => { const { w, d } = setUp({ cab: map.place('garage').stop, seed: 3, weather: 'rain' }, { hurry: 0.8 }), out: number[] = []; w.spawnVehicle({ kind: 'bus', x: -100, z: 217, heading: EAST }); d.goTo(map.place('theatre')); for (let i = 0; i < 3000; i++) { w.step(d.drive()); if (i % 300 === 0) out.push(w.cab.x, w.cab.z, w.cab.heading, w.cab.speed); } return out; }; expect(go()).toEqual(go()); });
  it('costs next to nothing', () => {
    const { w, d } = setUp({ cab: map.place('hut').stop }); for (let i = 0; i < 40; i++) w.spawnVehicle({ kind: 'car', x: -200 + i * 10, z: -44.9, heading: WEST }); d.goTo(map.place('hotel')); const runs: number[] = [];
    // The box is shared. Charge the driver for its own CPU, including traffic scans, not for time descheduled.
    const micros = (): number => { if (!process.threadCpuUsage) return performance.now() * 1000; const t = process.threadCpuUsage(); return t.user + t.system; };
    for (let k = 0; k < 8 && d.status !== 'arrived'; k++) { let spent = 0; for (let i = 0; i < 300; i++) { const t = micros(), input = d.drive(); spent += micros() - t; w.step(input); } runs.push(spent / 300); } expect(Math.min(...runs)).toBeLessThan(20); // microseconds; the best of several, because the machine has other things to do
  });
});
