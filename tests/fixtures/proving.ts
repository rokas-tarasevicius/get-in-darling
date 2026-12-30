import { NO_INPUT, wrapAngle, type CabInput, type CabState, type SimMap, type Solid } from '../../src/contracts';
import { createRng } from '../../src/sim/rng';
import { CAB } from '../../src/sim/vehicle/spec';
import { createSimWorld, type WorldOptions } from '../../src/sim/world';
import { airfield } from './airfield';

export const MPH = 0.44704, DEG = 180 / Math.PI;
type Pedals = Partial<CabInput> | ((t: number, s: CabState) => Partial<CabInput>);

/** A world on the proving ground with the few verbs a test driver needs. */
export function testDrive(o: Partial<WorldOptions> = {}) {
  const world = createSimWorld({ map: airfield(), cab: { x: 0, z: 0, heading: 0 }, ...o }), s = world.cab;
  const run = (seconds: number, input: Pedals = {}, each?: (t: number) => void): void => { const n = Math.round(seconds * 60); for (let i = 0; i < n; i++) { world.step({ ...NO_INPUT, ...(typeof input === 'function' ? input(i / 60, s) : input) }); each?.((i + 1) / 60); } };
  /** Runs until `done`, returns the seconds it took, or Infinity after `limit`. */
  const until = (done: () => boolean, input: Pedals = {}, limit = 60): number => { for (let i = 0; i < limit * 60; i++) { if (done()) return i / 60; world.step({ ...NO_INPUT, ...(typeof input === 'function' ? input(i / 60, s) : input) }); } return Infinity; };
  return { world, s, run, until, reach: (speed: number): number => until(() => s.speed >= speed, { throttle: 1 }) };
}
/** Where the outside of the outer front tyre touches the road, for measuring kerb to kerb. */
export const outerFront = (s: CabState, dir: number): [number, number] => { const sh = Math.sin(s.heading), ch = Math.cos(s.heading), b = -dir * (CAB.track / 2 + CAB.tyreWidth / 2); return [s.x + sh * CAB.front + ch * b, s.z - ch * CAB.front + sh * b]; };
/** How far a heading has turned since the last call, added up, so it can go past half a circle. */
export const turnCounter = (s: CabState) => { let last = s.heading, sum = 0; return (): number => { sum += wrapAngle(s.heading - last); last = s.heading; return sum; }; };

const inside = (ring: ArrayLike<number>, x: number, z: number): boolean => { let c = false; for (let i = 0, k = ring.length - 2; i < ring.length; k = i, i += 2) if (ring[i + 1] > z !== ring[k + 1] > z && x < ((ring[k] - ring[i]) * (z - ring[i + 1])) / (ring[k + 1] - ring[i + 1]) + ring[i]) c = !c; return c; };
const turnOf = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number): number => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
const cross = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number, dx: number, dz: number): boolean => turnOf(ax, az, bx, bz, cx, cz) * turnOf(ax, az, bx, bz, dx, dz) < 0 && turnOf(cx, cz, dx, dz, ax, az) * turnOf(cx, cz, dx, dz, bx, bz) < 0;
/** At the height of the cab. An arch it got under is allowed to be this low. */
const inTheWay = (o: Solid, s: CabState): boolean => o.maxY > s.y + 0.35 && o.minY < s.y + 1.1;
/** Checks the cab against every solid the slow, obvious way, sharing nothing with the physics. Returns what it is inside, if anything. */
export function overlapping(map: SimMap, s: CabState, tolerance = 0.02, counts = inTheWay): string | null {
  const sh = Math.sin(s.heading), ch = Math.cos(s.heading), hl = CAB.length / 2 - tolerance, hw = CAB.width / 2 - tolerance, ex = hl * Math.abs(sh) + hw * Math.abs(ch), ez = hl * Math.abs(ch) + hw * Math.abs(sh);
  for (const o of map.solidsNear(s.x, s.z, 2.7)) {
    if (o.maxX < s.x - ex || o.minX > s.x + ex || o.maxZ < s.z - ez || o.minZ > s.z + ez || !counts(o, s)) continue;
    for (let a = -8; a <= 8; a++) for (let b = -2; b <= 2; b++) { if (Math.abs(a) !== 8 && Math.abs(b) !== 2) continue; const f = (hl * a) / 8, r = (hw * b) / 2; if (inside(o.ring, s.x + sh * f + ch * r, s.z - ch * f + sh * r)) return `${o.kind} ${o.id}`; }
    for (let i = 0; i < o.ring.length; i += 2) { const dx = o.ring[i] - s.x, dz = o.ring[i + 1] - s.z; if (Math.abs(dx * sh - dz * ch) < hl && Math.abs(dx * ch + dz * sh) < hw) return `corner of ${o.kind} ${o.id}`; }
    // A wall thinner than the gaps between those points: does any side of it cross a diagonal or a side of the cab?
    const corner = (a: number, b: number): [number, number] => [s.x + sh * hl * a + ch * hw * b, s.z - ch * hl * a + sh * hw * b], lines = [[1, 1, -1, -1], [1, -1, -1, 1], [1, -1, 1, 1], [-1, -1, -1, 1], [1, 1, -1, 1], [1, -1, -1, -1]];
    for (const [a, b, c, d] of lines) { const [ax, az] = corner(a, b), [bx, bz] = corner(c, d); for (let i = 0, k = o.ring.length - 2; i < o.ring.length; k = i, i += 2) if (cross(ax, az, bx, bz, o.ring[k], o.ring[k + 1], o.ring[i], o.ring[i + 1])) return `${o.kind} ${o.id} across the cab`; }
  }
  return null;
}

/** Whether the map runs a lane through this solid ("building 12"): the cab may follow it, see `archway` in the cab. */
export function hasLane(map: SimMap, solid: string, at: { x: number; z: number }): boolean {
  const o = map.solidsNear(at.x, at.z, 4).find((s) => solid.endsWith(`${s.kind} ${s.id}`)); if (!o) return false;
  return [...map.graph.lanes, ...map.graph.links.filter((k) => k.turn === 'straight')].some(({ pts: p }) => { for (let i = 3; i < p.length; i += 3) for (let k = 0; k < 8; k++) { const f = (k + 0.5) / 8; if (inside(o.ring, p[i - 3] + (p[i] - p[i - 3]) * f, p[i - 1] + (p[i + 2] - p[i - 1]) * f)) return true; } return false; });
}
/**
 * Drives like a cat on the controls for five minutes from each seed, in random weather, half the time with silly upgrades. Reports anything
 * that should never happen: numbers that are not numbers, being inside a solid, leaving the map, or trying to move for ages and getting nowhere.
 * `anywhere` starts each drive on a random lane instead of at the hut.
 */
export function monkey(map: SimMap, seeds: number, first: number, anywhere = false): { minutes: number; problems: string[]; rescues: number; crashes: number; fastest: number } {
  const problems: string[] = [], p = map.playable, minX = Math.min(...p.map((q) => q.x)), maxX = Math.max(...p.map((q) => q.x)), minZ = Math.min(...p.map((q) => q.z)), maxZ = Math.max(...p.map((q) => q.z)); let rescues = 0, crashes = 0, fastest = 0;
  for (let seed = first; seed < first + seeds; seed++) {
    const r = createRng(seed), silly = r.chance(0.5), lane = anywhere ? r.pick(map.graph.lanes) : null, cab = lane ? { x: lane.pts[0], z: lane.pts[2], heading: Math.atan2(lane.pts[3] - lane.pts[0], lane.pts[2] - lane.pts[5]) } : undefined, world = createSimWorld({ map, seed, cab, weather: r.pick(['cloudy', 'rain', 'snow', 'storm', 'clear'] as const), assists: { steering: r(), stability: r() }, tuning: silly ? { power: r.range(1, 3), grip: r.range(0.8, 1.8), brakes: r.range(0.8, 2), suspension: r.range(0.5, 2), boost: r.range(1, 3) } : {} }), c = world.cab;
    world.on('rescued', () => rescues++); world.on('collision', () => crashes++);
    let input: CabInput = NO_INPUT, left = 0, ax = c.x, az = c.z, tried = 0, tipped = 0; const passing = new Set<number>(); // what it is under or over at the moment: sinking on its springs does not put it inside that
    for (let t = 0; t < 5 * 3600 && problems.length < 5; t++) {
      if (left-- <= 0) { left = r.int(4, 160); input = { ...NO_INPUT, throttle: r.chance(0.75) ? (r.chance(0.6) ? 1 : r()) : 0, brake: r.chance(0.15) ? r() : 0, steer: r.chance(0.3) ? 0 : r.chance(0.5) ? r.pick([-1, 1]) : r.range(-1, 1), handbrake: r.chance(0.12), savoy: r.chance(0.1), reverse: r.chance(0.25), boost: r.chance(0.2) }; }
      world.step(input); let bad = '';
      if (!Number.isFinite(c.x + c.y + c.z + c.heading + c.pitch + c.roll + c.vx + c.vy + c.vz + c.yawRate + c.comfort + c.slip + c.steerAngle + c.gLong + c.gLat + c.susp[0] + c.susp[1] + c.susp[2] + c.susp[3])) bad = 'not a number';
      if (t % 2 === 0) {
        for (const o of map.solidsNear(c.x, c.z, 2.7)) if (passing.has(o.id) || !inTheWay(o, c)) { if (!overlapping(map, c, 0, (q) => q === o)) passing.delete(o.id); else if (!inTheWay(o, c)) passing.add(o.id); }
        const o = overlapping(map, c, 0.02, (q, s) => inTheWay(q, s) && !passing.has(q.id)); if (o && !hasLane(map, o, c)) bad = `inside ${o}`;
      }
      if (c.x < minX || c.x > maxX || c.z < minZ || c.z > maxZ) bad = 'off the map';
      if (Math.abs(c.pitch) > 0.3 || Math.abs(c.roll) > 0.3) { // leaning, but no more than the ground does?
        const sh = Math.sin(c.heading), ch = Math.cos(c.heading), at = (a: number, b: number): number => map.ground(c.x + sh * a + ch * b, c.z - ch * a + sh * b, c.y).y, slope = (rise: number, run: number, most: number): number => Math.max(-most, Math.min(most, Math.atan2(rise, run)));
        tipped = Math.abs(c.pitch - slope(at(1.5, 0) - at(-1.5, 0), 3, 0.5)) > 0.3 || Math.abs(c.roll - slope(at(0, -0.8) - at(0, 0.8), 1.6, 0.4)) > 0.3 ? tipped + 1 : 0; if (tipped > 120) { bad = 'on its side'; tipped = 0; }
      } else tipped = 0;
      fastest = Math.max(fastest, Math.hypot(c.vx, c.vz));
      if (Math.hypot(c.x - ax, c.z - az) > 2) { ax = c.x; az = c.z; tried = 0; } else if (input.throttle > 0.3 && input.brake < 0.3 && !input.handbrake && !input.savoy && ++tried > 14 * 60) { bad = 'stuck for 14 s of trying'; tried = 0; }
      if (bad) problems.push(`${bad}, seed ${seed} tick ${t} at ${c.x.toFixed(2)}, ${c.z.toFixed(2)}`);
    }
  }
  return { minutes: seeds * 5, problems, rescues, crashes, fastest };
}
