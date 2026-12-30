import { expect, it } from 'vitest';
import { cabKit, NO_INPUT, type SimMap, type Solid } from '../../src/contracts';
import { Pilot, TEMPERS } from '../../src/game/pilot';
import { createTraffic } from '../../src/sim/traffic';
import { CAB } from '../../src/sim/vehicle/spec';
import { airfield } from '../fixtures/airfield';
import { gridMap } from '../fixtures/gridMap';
import { testDrive } from '../fixtures/proving';

it('uses the crowd traffic sees to reject a jump over a person and stop at a hail', () => {
  const d = testDrive({ map: airfield({ road: 8 }), cab: { x: -2, z: 0, heading: 0 }, traffic: createTraffic, density: { traffic: 0 } });
  const { world, s } = d;
  cabKit(s).fittings = { jump: true };
  const ped = world.spawnPed({ x: -2, z: -16, heading: 0, anim: 'wait' });
  d.reach(9);
  world.step({ ...NO_INPUT, jump: true });
  expect(cabKit(s).jumping).toBe(false);
  world.setPed(ped, { x: -4.5, z: -60, hailing: true });
  d.run(14, () => ({ cruise: true, throttle: s.speed < 9 ? 0.35 : 0.06 }));
  expect(Math.abs(s.z + 60)).toBeLessThan(1.6);
  expect(Math.abs(s.speed)).toBeLessThan(0.05);
});

it('asks for a new route on a street change and retains the destination', () => {
  const map = gridMap(), a = map.place('hut').stop, b = map.place('theatre').stop;
  const { world } = testDrive({ map, cab: a });
  const pilot = new Pilot(world);
  pilot.go({ edge: b.edge, t: b.t }, b);
  const route = pilot.route;
  expect(route).toBeTruthy();
  Object.assign(world.streets!, { revision: world.streets!.revision + 1 });
  world.step(pilot.drive(1 / 60));
  expect(pilot.route !== route).toBe(true);
  expect(pilot.route?.length).toBeCloseTo(route!.length);
});

const east = Math.PI / 2;
// A zero-distance tow exercises the local recovery planner without moving the cab.
it.each([false, true])('brakes behind a car at rest or coming to a sudden stop, recovery %s', (recovery) => {
  for (const pace of [0, 8, 12, 14]) {
    const z = 217.5, map = gridMap(), { world, s } = testDrive({ map, cab: { x: -215, z, heading: east } });
    const pilot = new Pilot(world, TEMPERS.brisk), goal = { x: 190, z };
    const x = pace ? -183 : -66;
    world.spawnVehicle({ kind: 'car', x, z, heading: east, pace, route: Float32Array.of(x, 8, z, -66, 8, z) });
    const leader = world.vehicles[0];
    let closest = Infinity, top = 0, stopped = 0, hits = 0;
    world.on('collision', () => hits++);
    pilot.go(goal, goal);
    if (recovery) pilot.lift(0);
    for (let i = 0; i < 25 * 60 && stopped < 60; i++) {
      world.step(pilot.drive(1 / 60));
      const gap = leader.x - s.x - (leader.length + CAB.length) / 2;
      top = Math.max(top, s.speed);
      closest = Math.min(closest, gap);
      stopped = leader.speed === 0 && gap < 8 && Math.abs(s.speed) < 0.1 ? stopped + 1 : 0;
    }
    expect(top).toBeGreaterThan(10);
    expect(hits).toBe(0);
    expect(closest).toBeGreaterThan(1.5);
    expect(stopped).toBe(60);
  }
});

it.each([false, true])('leaves an oncoming van room beside five parked cars, recovery %s', (recovery) => {
  const base = gridMap(), z = 38;
  const parked: Solid[] = Array.from({ length: 5 }, (_, j) => {
    const a = j * 5, b = a + 4.4;
    return { id: 10000 + j, kind: 'parked', minX: a, maxX: b, minZ: 35.5, maxZ: 37.3, minY: 8, maxY: 11,
      ring: Float32Array.of(a, 35.5, a, 37.3, b, 37.3, b, 35.5) };
  });
  const map: SimMap = { ...base, solidsNear: (x, z, r) => base.solidsNear(x, z, r).concat(
    parked.filter((p) => p.maxX >= x - r && p.minX <= x + r && p.maxZ >= z - r && p.minZ <= z + r)) };
  const { world, s } = testDrive({ map, cab: { x: -65, z, heading: east } });
  const pilot = new Pilot(world, TEMPERS.brisk), goal = { x: 122, z };
  world.spawnVehicle({ kind: 'van', x: 87, z: 41.5, heading: -east, pace: 8, route: Float32Array.of(87, 9, 41.5, -80, 9, 41.5) });
  let narrowest = Infinity, widest = 0, hits = 0, passedAt = Infinity;
  world.on('collision', () => hits++);
  pilot.go(goal, goal);
  if (recovery) pilot.lift(0);
  for (let i = 0; i < 18 * 60 && s.x < 40; i++) {
    world.step(pilot.drive(1 / 60));
    if (Math.abs(world.vehicles[0].x - s.x) < 0.2) passedAt = s.x;
    if (s.x >= 0 && s.x <= 24) {
      const gap = s.z - CAB.width / 2 - parked[0].maxZ;
      narrowest = Math.min(narrowest, gap);
      widest = Math.max(widest, gap);
    }
  }
  expect(s.x).toBeGreaterThanOrEqual(40);
  expect(hits).toBe(0);
  expect(passedAt).toBeGreaterThan(0);
  expect(passedAt).toBeLessThan(24);
  expect(narrowest).toBeGreaterThan(0.2);
  expect(widest).toBeLessThan(0.6);
});
