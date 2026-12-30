import { NO_INPUT, type Clock, type SimWorld, type SystemHost, type Vehicle, type WeatherPreset } from '../../src/contracts';
import { createTraffic } from '../../src/sim/traffic';
import type { Car } from '../../src/sim/traffic/car';
import type { Driver } from '../../src/sim/traffic/drive';
import type { Fleet } from '../../src/sim/traffic/fleet';
import { boxGap } from '../../src/sim/traffic/geom';
import type { Router } from '../../src/sim/traffic/route';
import { createSimWorld } from '../../src/sim/world';
import { gridMap } from '../fixtures/gridMap';

/** The test map with real traffic on it, and a way to see inside. */
export const map = gridMap();
export type Inside = ReturnType<typeof createTraffic> & { cars: Car[]; fleet: Fleet; router: Router; driver: Driver };
export interface Rig { world: SimWorld; traffic: Inside; host: SystemHost }
export interface RigOptions { seed?: number; at?: string; clock?: Partial<Clock>; density?: number; weather?: WeatherPreset; cab?: { x: number; z: number; heading: number } }

export const rig = (o: RigOptions = {}): Rig => {
  let traffic!: Inside, host!: SystemHost;
  const world = createSimWorld({ map, seed: o.seed ?? 1, weather: o.weather ?? 'cloudy', clock: { month: 10, minutes: 17.5 * 60, weekday: 3, ...o.clock }, density: { traffic: o.density ?? 0.6, people: 0 }, cab: o.cab ?? map.place(o.at ?? 'station').stop, traffic: (h) => { host = h; return (traffic = createTraffic(h) as Inside); } });
  return { world, traffic, host };
};
export const run = (r: Rig, seconds: number, each?: (tick: number) => void): void => { for (let i = 0; i < seconds * 60; i++) { r.world.step(NO_INPUT); each?.(i); } };

type Box = Pick<Vehicle, 'x' | 'z' | 'heading' | 'length' | 'width'>;
export const CAB = { length: 4.86, width: 1.88 };
export const cabBox = (r: Rig): Box => ({ x: r.world.cab.x, z: r.world.cab.z, heading: r.world.cab.heading, ...CAB });
/** Clear distance between two boxes, negative when they overlap. */
export const gap = (a: Box, b: Box): number => boxGap(a.x, a.z, a.heading, a.length / 2, a.width / 2, b.x, b.z, b.heading, b.length / 2, b.width / 2);
/** Deepest overlap between any two vehicles right now. */
export const deepest = (r: Rig): number => { let g = 0; const c = r.traffic.cars; for (let i = 0; i < c.length; i++) for (let k = i + 1; k < c.length; k++) if (Math.abs(c[i].x - c[k].x) < 14 && Math.abs(c[i].z - c[k].z) < 14 && Math.abs(c[i].y - c[k].y) < 2.8) g = Math.min(g, gap(c[i], c[k])); return g; };
/** Middle of the kerb lane of a named street, by the z or x of the block it is in. */
export const midLane = (street: string, near: { x: number; z: number }, dir: 1 | -1): { lane: number; x: number; z: number; heading: number } => {
  let best = Infinity, out = { lane: -1, x: 0, z: 0, heading: 0 };
  for (const l of map.graph.lanes) { const e = map.graph.edges[l.edge]; if (map.graph.names[e.name] !== street || l.dir !== dir || l.index) continue; const m = Math.floor(l.pts.length / 6) * 3, d = Math.hypot(l.pts[m] - near.x, l.pts[m + 2] - near.z); if (d < best) { best = d; out = { lane: l.id, x: l.pts[m], z: l.pts[m + 2], heading: Math.atan2(l.pts[m + 3] - l.pts[m], -(l.pts[m + 5] - l.pts[m + 2])) }; } }
  return out;
};
