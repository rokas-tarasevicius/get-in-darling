import { describe, expect, it } from 'vitest';
import { NO_INPUT, type SimEvents } from '../../src/contracts';
import { cabBox, gap, map, midLane, rig, run } from './rig';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { createSimWorld } from '../../src/sim/world';
import { createTraffic } from '../../src/sim/traffic';
import { crossesBox } from '../../src/sim/vehicle/collide';
import type { Inside } from './rig';

const CAB_HALF = 2.44;

describe('traffic and the player', () => {
  it('goes round a cab left in the road, without touching it, when nothing is coming', () => {
    const spot = midLane('Saffron Road', { x: -55, z: 175 }, 1), r = rig({ seed: 2, density: 0, cab: spot }), seg = r.traffic.net.lane(spot.lane), past = new Set<number>(); let touch = 9;
    run(r, 4); // long enough that it is plainly not just pausing
    for (const [i, kind] of (['car', 'van', 'cycle', 'suv'] as const).entries()) { const c = r.traffic.fleet.make(kind); c.place(seg, 24 - i * 7, c.two ? -1.2 : 0, 0); r.traffic.cars.push(c); }
    run(r, 45, () => { for (const c of r.traffic.cars) { if (c.z - r.world.cab.z > 6) past.add(c.id); touch = Math.min(touch, gap(c, cabBox(r))); } });
    expect(touch).toBeGreaterThan(0); expect(past.size).toBe(4);
  });

  it('waits behind a cab that blocks a narrow street, and hoots', () => {
    const spot = midLane('Drovers Lane', { x: 0, z: 130 }, 1), r = rig({ seed: 1, density: 1, cab: spot }), horns: SimEvents['horn'][] = []; r.world.on('horn', (h) => horns.push(h));
    const e = r.traffic.net.lane(spot.lane), car = r.traffic.fleet.make('van'); r.traffic.cars.push(car); car.place(e, 12, 0, 5); let touch = 1;
    run(r, 25, () => { touch = Math.min(touch, gap(car, cabBox(r))); });
    expect(touch).toBeGreaterThan(-0.02); expect(touch).toBeLessThan(6); expect(horns.some((h) => h.vehicle === car.id)).toBe(true);
  });

  it('drops back when the cab in front goes into reverse, and only then', () => {
    const behind = (reverse: boolean): number => {
      const spot = midLane('Drovers Lane', { x: 0, z: 130 }, 1), r = rig({ seed: 1, density: 0, cab: spot }), e = r.traffic.net.lane(spot.lane), car = r.traffic.fleet.make('car'); r.traffic.cars.push(car); car.place(e, Math.max(1, e.path.project(r.world.cab.x, r.world.cab.z, e.len / 2, e.len, e.len) - 6.5 - car.nose), 0, 0);
      run(r, 6); expect(gap(car, cabBox(r))).toBeLessThan(2.6); for (let i = 0; i < 360; i++) r.world.step({ ...NO_INPUT, reverse, brake: reverse ? 0 : 1 }); return gap(car, cabBox(r));
    };
    expect(behind(true)).toBeGreaterThan(3.5); expect(behind(false)).toBeLessThan(2.6);
  });

  it('slides when it is hit, then finds its way back to its lane', () => {
    const r = rig({ seed: 7, density: 0.25 }); run(r, 5); const horns: string[] = []; r.world.on('horn', (h) => horns.push(h.why));
    const c = r.traffic.cars.find((k) => !k.two && k.plan[0].lane && k.plan[0].len - k.s > 35 && k.speed > 3)!; expect(c).toBeTruthy();
    const side = [Math.cos(c.heading), Math.sin(c.heading)], j = c.body.mass * 3, x = c.x, z = c.z; r.traffic.knock(c.id, side[0] * j, side[1] * j, c.x + Math.sin(c.heading), c.z - Math.cos(c.heading));
    let far = 0; run(r, 2, () => { far = Math.max(far, Math.abs((c.x - x) * side[0] + (c.z - z) * side[1])); }); expect(far).toBeGreaterThan(0.3);
    run(r, 20); expect(r.traffic.cars.includes(c) ? Math.abs(c.lat - c.aim) : 0).toBeLessThan(0.8); expect(horns).toContain('anger');
  });

  it('drives a route for the game by the rules of the road, then stops', () => {
    const r = rig({ seed: 1, density: 0.3 }), a = map.place('hut').stop, b = map.place('theatre').stop, route = map.graph.route(a, b, 'car')!;
    const id = r.world.spawnVehicle({ kind: 'car', x: route.pts[0], z: route.pts[2], heading: a.heading, route: route.pts, pace: 9 }), c = r.traffic.cars.find((k) => k.id === id)!;
    let still = 0; run(r, 130, () => { still = Math.abs(c.speed) < 0.05 ? still + 1 : 0; });
    expect(Math.hypot(c.x - route.pts[route.pts.length - 3], c.z - route.pts[route.pts.length - 1])).toBeLessThan(14); expect(still).toBeGreaterThan(60);
    r.world.removeVehicle(id); expect(r.world.vehicles.some((v) => v.id === id)).toBe(false);
  });
});

/** Players had cars nose to nose with them for minutes, above all where a passenger asks to be turned round six times. */
describe('the player turning round in the road', () => {
  it('has the others stop short of a turn in the road, and nobody closes up until it is done', () => {
    const spot = midLane('Saffron Road', { x: -55, z: 175 }, 1), r = rig({ seed: 2, density: 0, cab: { ...spot, heading: spot.heading + 1.3 } }), seg = r.traffic.net.lane(spot.lane), on = seg.path.project(spot.x, spot.z, seg.len / 2, seg.len, seg.len);
    const c = r.traffic.fleet.make('car'), b = r.traffic.fleet.make('van'); c.place(seg, Math.max(6, on - 24), 0, 6); b.place(seg, Math.max(0.5, on - 34), 0, 6); r.traffic.cars.push(c, b); let least = 9;
    for (let i = 0; i < 15 * 60; i++) { r.world.step({ ...NO_INPUT, brake: 1 }); least = Math.min(least, gap(c, cabBox(r))); } expect(least).toBeGreaterThan(3); expect(c.speed).toBeLessThan(0.3);
  });
  it('is given room by a car nose to nose with it after a few seconds, with somebody behind that car as well', () => {
    for (const queue of [false, true]) {
      const spot = midLane('Saffron Road', { x: -55, z: 175 }, 1), r = rig({ seed: 2, density: 0, cab: { ...spot, heading: spot.heading + Math.PI } }), seg = r.traffic.net.lane(spot.lane), on = seg.path.project(r.world.cab.x, r.world.cab.z, seg.len / 2, seg.len, seg.len);
      const c = r.traffic.fleet.make('car'); c.place(seg, on - CAB_HALF - 2 - c.nose, 0, 0); r.traffic.cars.push(c); if (queue) { const b = r.traffic.fleet.make('car'); b.place(seg, on - CAB_HALF - 2 - c.nose - 7, 0, 0); r.traffic.cars.push(b); }
      let at = Infinity; for (let i = 0; i < 25 * 60 && at === Infinity; i++) { r.world.step({ ...NO_INPUT, brake: 1 }); if (gap(c, cabBox(r)) > 4) at = i / 60; } expect(at, queue ? 'with a queue' : 'alone').toBeLessThan(queue ? 16 : 9);
    }
  });
  it('gets six turns done by hand in Upper Woburn Place on a January evening, in hardly more time than in an empty street', { timeout: 900_000 }, async () => {
    const real = await loadSimMap(fileSource()), lane = real.graph.lanes.find((l) => real.graph.names[real.graph.edges[l.edge].name] === 'Upper Woburn Place' && l.length > 90 && l.dir === 1)!, m = 3 * Math.floor(lane.pts.length / 6), p = lane.pts, cab = { x: p[m], z: p[m + 2], heading: Math.atan2(p[m + 3] - p[m], p[m + 2] - p[m + 5]) };
    const six = (traffic: number, seed: number): number => {
      let t!: Inside; const w = createSimWorld({ map: real, seed, cab, clock: { month: 1, day: 7, minutes: 19 * 60 + 41 }, traffic: (h) => (t = createTraffic(h) as Inside), density: { traffic, people: 0 } }), c = w.cab; let took = 0; for (let i = 0; i < 300; i++) w.step({ ...NO_INPUT, throttle: c.speed < 6 ? 0.4 : 0, cruise: true });
      for (let turn = 0; turn < 6; turn++) {
        let gear = 1, still = 0; const from = c.heading;
        for (let i = 0; i < 40 * 60 && Math.cos(c.heading - from) > -0.86; i++, took++) { // full lock to and fro, and the other gear when something is close
          const v = Math.abs(c.speed), look = 0.35 + v * 0.5, x = c.x + Math.sin(c.heading) * gear * look, z = c.z - Math.cos(c.heading) * gear * look, h = c.heading + ((c.steerAngle * look) / 3) * gear, box = { x, z, heading: h, length: 4.88, width: 1.89 };
          const stop = real.solidsNear(x, z, 3).some((o) => o.maxY > c.y + 0.3 && o.minY < c.y + 1.5 && crossesBox(o.ring, x, z, Math.sin(h), Math.cos(h), 0.05)) || t.cars.some((q) => Math.hypot(q.x - x, q.z - z) < 12 && gap(q, box) < 0.15);
          still = v < 0.1 ? still + 1 : 0; if (still > (stop ? 24 : 90)) { gear = -gear; still = 0; } w.step({ ...NO_INPUT, ...(stop ? { brake: 1 } : { throttle: v < 2.2 ? 0.45 : 0, steer: gear, reverse: gear < 0 }) });
        }
        for (let i = 0; i < 5 * 60; i++) w.step({ ...NO_INPUT, throttle: c.speed < 7 ? 0.5 : 0, cruise: true });
      }
      return took / 60;
    };
    const alone = six(0, 1), busy = [1, 2, 3, 4].map((seed) => six(1.2, seed)); expect(Math.max(...busy), `${busy.map((b) => b.toFixed(0)).join(', ')} s, alone ${alone.toFixed(0)}`).toBeLessThan(alone + 45); expect(busy.reduce((a, b) => a + b, 0) / 4).toBeLessThan(alone + 20);
  });
});
