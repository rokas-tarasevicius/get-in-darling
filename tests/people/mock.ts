import type { SystemHost, Vehicle, VehicleKind } from '../../src/contracts';
import type { KerbCall, Streets } from '../../src/sim/traffic/api';
import { Net } from '../../src/sim/traffic/net';
import { sightRaster } from '../../src/sim/traffic/raster';
import { Signals } from '../../src/sim/traffic/signals';

export type Open = { -readonly [K in keyof KerbCall]: KerbCall[K] };
/** Traffic that does exactly what a test tells it to: real crossings and signals, and vehicles that are only put where the test puts them. */
export const mockStreets = (host: SystemHost): Streets & { calls: Open[]; vehicles: Vehicle[]; clear: boolean; /** The half of the road next to whoever asks is clear, whatever the rest is. */ near: boolean; put(kind: VehicleKind, x: number, z: number, heading: number, speed?: number): Vehicle } => {
  const net = new Net(host.map), signals = new Signals(host.map, net), sight = sightRaster(host.map), vehicles: Vehicle[] = [], calls: Open[] = []; let next = 5000;
  return {
    net, sight, calls, vehicles, clear: true, near: false,
    step() { signals.tick(host.time); for (const v of vehicles) { v.x += (Math.sin(v.heading) * v.speed) / 60; v.z -= (Math.cos(v.heading) * v.speed) / 60; } },
    signal: (g, p) => signals.phase(g, p), pedSignal: (c) => { const k = net.crossings[c]; return k ? signals.walk(k) : 'walk'; },
    spawn: () => 0, remove: () => {}, knock: () => {}, mass: () => 0, reset: () => {},
    vehiclesNear(x, z, r, out) { let n = 0; vehicles.forEach((v, i) => { if (Math.hypot(v.x - x, v.z - z) <= r && n < out.length) out[n++] = i; }); return n; },
    clearToCross(_c, _dir, _speed, _nerve, _at = 0, upTo = 1) { return this.clear || (this.near && upTo < 1); },
    put(kind, x, z, heading, speed = 0) { const v: Vehicle = { id: next++, kind, x, y: host.map.ground(x, z, host.map.terrain(x, z)).y, z, heading, pitch: 0, speed, steer: 0, length: kind === 'bus' ? 11 : 4.8, width: kind === 'bus' ? 2.5 : 1.9, colour: 0, variant: 0, braking: false, indicator: 0, siren: false, label: '', edge: -1, lane: -1, occupied: false }; vehicles.push(v); return v; },
  };
};
export type Mock = ReturnType<typeof mockStreets>;
