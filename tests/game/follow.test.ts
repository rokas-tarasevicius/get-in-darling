import { expect, it } from 'vitest';
import type { SimWorld } from '../../src/contracts';
import { legTo, Trip } from '../../src/game/trip';
import { project } from '../../src/map/line';
import { createGhostWorld } from '../../tools/bot/ghost';
import { gridMap } from '../fixtures/gridMap';

it('takes the way of the bus in front, and our own again when it has gone', () => {
  const map = gridMap(), world: SimWorld = createGhostWorld({ map, seed: 3, rough: 0 }), at = (id: string) => map.place(id).stop, a = at('station'), b = at('hospital'), via = at('museum');
  world.placeCab(a.x, a.z, a.heading); const trip = new Trip(world, [legTo(map.place('hospital'), true)]), own = trip.route!, bus = map.graph.route({ edge: a.edge, t: a.t }, { edge: via.edge, t: via.t }, 'cab', { heading: a.heading })!;
  expect(project(own.pts, via.x, via.z).dist).toBeGreaterThan(20);
  trip.behind(bus.pts); const r = trip.route!; expect(project(r.pts, via.x, via.z).dist).toBeLessThan(5); expect(Math.hypot(r.pts[r.pts.length - 3] - b.x, r.pts[r.pts.length - 1] - b.z)).toBeLessThan(8); expect(r.length).toBeGreaterThan(own.length);
  trip.update(0.1); expect(trip.route).toBe(r); expect(trip.lost()).toBe(false);
  // One that goes past the door and round the block does not take us with it.
  const past = map.graph.route({ edge: b.edge, t: b.t }, { edge: a.edge, t: a.t }, 'cab', { heading: b.heading })!; trip.behind(Float32Array.from([...own.pts, ...past.pts])); expect(trip.route!.length).toBeLessThan(own.length + 25); expect(Math.hypot(trip.route!.pts.at(-3)! - b.x, trip.route!.pts.at(-1)! - b.z)).toBeLessThan(8);
  trip.behind(null); expect(project(trip.route!.pts, via.x, via.z).dist).toBeGreaterThan(20); expect(trip.route!.length).toBeCloseTo(own.length, 0);
});
