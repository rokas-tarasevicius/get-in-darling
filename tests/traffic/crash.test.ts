import { describe, expect, it } from 'vitest';
import { bench, bridge, CASES, put, type Bench } from '../../dev/crash/cases';
import { NO_INPUT, wrapAngle } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { createTraffic } from '../../src/sim/traffic';
import { boxGap, inBox } from '../../src/sim/traffic/geom';
import { createSimWorld } from '../../src/sim/world';
import { CAB } from '../../src/sim/vehicle/spec';

const map = await loadSimMap(fileSource()), DEG = 180 / Math.PI;
/** Drives one of the cases of the crash bench on the real Westminster Bridge and hands over what happened. */
const crash = (name: string, mph: number, seconds = 5): Bench => {
  const world = createSimWorld({ map, seed: 5, weather: 'clear', clock: { month: 6, minutes: 720 }, traffic: createTraffic }), b = bench(world, CASES.find((c) => c.name === name)!, mph, seconds)!;
  while (!b.done) { world.step(b.read()); b.after(); } return b;
};
const since = (b: Bench, t = 0) => b.log.filter((m) => m.t >= t);

describe('a shunt', () => {
  it.each([10, 30, 45])('dead straight into the back of a car at %i mph spins neither of them', (mph) => {
    const b = crash('rear-car', mph), all = since(b), h = all[0].cab.h, k = all[0].cars[0].h;
    for (const m of all.filter((q) => q.t < 2)) { expect(Math.abs(wrapAngle(m.cab.h - h)) * DEG).toBeLessThan(2); expect(Math.abs(wrapAngle(m.cars[0].h - k)) * DEG).toBeLessThan(2); }
    expect(b.bangs.filter((q) => q.impulse > 2600)).toHaveLength(1);
  });
  it.each(['rear-car', 'flank-car', 'van'])('leaves the other one with its wheels on the road and on its way within eight seconds: %s', (name) => {
    const b = crash(name, 30, 9); for (const m of since(b)) expect(Math.abs(m.cars[0].y - m.cars[0].ground)).toBeLessThan(0.12);
    expect(Math.max(...since(b, 1).map((m) => (m.cars[0].why === 'hit' ? m.t : 0)))).toBeLessThan(5); expect(since(b, 8).some((m) => m.cars[0].v > 1)).toBe(true);
  });
  it('stops a bus, whose driver does not carry on as if nothing had been', () => {
    const b = crash('bus-rear', 30); for (const m of since(b, 1).filter((q) => q.t < 2.4)) expect(m.cars[0].v).toBeLessThan(0.3); expect(b.other.some((o) => o.what === 'horn anger')).toBe(true);
  });
  it('is one when the car behind cannot stop in time: it does not turn to stone at the bumper', () => {
    for (const name of ['hit-behind', 'hit-bus']) { const b = crash(name, 0, 3), a = b.log[0].cab, z = b.log[b.log.length - 1].cab; expect(b.bangs, name).toHaveLength(1); expect(Math.hypot(z.x - a.x, z.z - a.z), name).toBeGreaterThan(0.05); expect(Math.min(...b.log.map((m) => m.cars[0].gap)), name).toBeGreaterThan(-0.2); }
  });
  it('does not push a car through a row of bollards or a rail', () => {
    for (const [name, mph] of [['slant-car', 45], ['sideways', 45], ['flank-back', 45]] as const) {
      const b = crash(name, mph); let inside = 0; for (const m of since(b)) { const o = b.cars[0], q = m.cars[0]; if (map.solidsNear(q.x, q.z, o.hl + 1).some((s) => s.minY < q.y + 1.2 && s.maxY > q.y + 0.35 && inBox(s.ring, q.x, q.z, q.h, o.hl - 0.12, o.hw - 0.12))) inside++; } expect(inside, name).toBe(0);
    }
  });
});

describe('riders', () => {
  it.each(['cycle', 'cycle-across', 'cycle-still', 'moped'])('are never under the cab, however it comes at them: %s', (name) => {
    for (const mph of [10, 20, 30, 45]) {
      const b = crash(name, mph, 6), c = b.cars[0]; expect(Math.min(...b.log.map((m) => m.cars[0].gap)), `${mph} mph`).toBeGreaterThan(-0.02); expect(b.bangs).toHaveLength(0);
      expect(b.log[b.log.length - 1].cars[0].v, 'and ride on').toBeGreaterThan(1); expect(c.roll).toBe(0);
    }
  });
});

it('shut in between two vans, the cab leans on them and gets out without driving through either', () => {
  const world = createSimWorld({ map, seed: 5, clock: { month: 6, minutes: 720 }, density: { traffic: 0, people: 0 }, traffic: createTraffic }), lane = bridge(map), p = lane.pts, h = Math.atan2(p[3] - p[0], p[2] - p[5]), k = Math.floor(p.length / 6) * 3; world.placeCab(p[k], p[k + 2], h, p[k + 1]);
  const cab = world.cab, at = (d: number): [number, number] => [cab.x + Math.sin(cab.heading) * d, cab.z - Math.cos(cab.heading) * d], vans = [5.1, -5.1].map((d) => put(world, lane, 'van', ...at(d), cab.heading, 0)), x = cab.x, z = cab.z; let deep = 0, far = 0;
  for (const v of vans) v.script = { pace: 0, done: true }; // they have no intention of going anywhere
  for (let i = 0; i < 25 * 60 && far < 3; i++) { world.step({ ...NO_INPUT, throttle: 1 }); far = Math.hypot(cab.x - x, cab.z - z); for (const v of vans) deep = Math.min(deep, boxGap(cab.x, cab.z, cab.heading, CAB.length / 2, CAB.width / 2, v.x, v.z, v.heading, v.hl, v.hw)); }
  expect(far).toBeGreaterThan(2.9); expect(deep).toBeGreaterThan(-0.1);
});
