import type { Ped, PeopleSystem, SignalColour, SignalGroup, SystemHost, TrafficSystem, Vehicle, VehicleKind } from '../contracts';

/** Colour of one phase of a signal group on a fixed cycle. Red-amber fills the last two seconds before green. */
export const fixedSignal = (g: SignalGroup, phase: number, time: number): SignalColour => {
  let cycle = 0; for (const p of g.phases) cycle += p.green + p.amber + p.allRed;
  let t = (time + g.offset) % cycle, start = 0;
  for (let i = 0; i < phase; i++) start += g.phases[i].green + g.phases[i].amber + g.phases[i].allRed;
  t = (t - start + cycle) % cycle; const p = g.phases[phase];
  return t < p.green ? 'green' : t < p.green + p.amber ? 'amber' : t >= cycle - 2 ? 'red-amber' : 'red';
};

export const VEHICLE_SIZE: Record<VehicleKind, { length: number; width: number; mass: number }> = {
  car: { length: 4.3, width: 1.8, mass: 1400 }, suv: { length: 4.7, width: 1.95, mass: 2000 }, van: { length: 5.4, width: 2, mass: 2400 }, luton: { length: 6.6, width: 2.2, mass: 3300 }, lorry: { length: 9, width: 2.5, mass: 14000 },
  bus: { length: 10.9, width: 2.55, mass: 12500 }, cab: { length: 4.86, width: 1.87, mass: 2350 }, cycle: { length: 1.8, width: 0.6, mass: 0 }, ebike: { length: 1.8, width: 0.6, mass: 0 },
  moped: { length: 1.9, width: 0.75, mass: 0 }, police: { length: 4.6, width: 1.85, mass: 1700 }, ambulance: { length: 6.5, width: 2.1, mass: 4600 }, fire: { length: 8.2, width: 2.5, mass: 13000 }, 'bin-lorry': { length: 9.8, width: 2.5, mass: 18000 },
};

/** Signals on a timer and only the vehicles the game asks for, driven along their line. Stands in for `src/sim/traffic`. */
export function createQuietTraffic(host: SystemHost): TrafficSystem {
  interface Body { v: Vehicle; route?: Float32Array; at: number; pace: number; kx: number; kz: number; spin: number }
  const vehicles: Vehicle[] = [], bodies = new Map<number, Body>(); let next = 1;
  return {
    vehicles,
    signal: (g, p) => { const s = host.map.graph.signals[g]; return s ? fixedSignal(s, p, host.time) : 'green'; },
    pedSignal: () => 'stop', mass: (id) => { const b = bodies.get(id); return b ? VEHICLE_SIZE[b.v.kind].mass : 0; }, reset: () => {},
    spawn: (o) => {
      const s = VEHICLE_SIZE[o.kind], id = next++, y = host.map.ground(o.x, o.z, host.cab.y).y;
      const v: Vehicle = { id, kind: o.kind, x: o.x, y, z: o.z, heading: o.heading, pitch: 0, speed: 0, steer: 0, length: s.length, width: s.width, colour: id % 12, variant: id % 5, braking: true, indicator: 0, siren: false, label: o.label ?? '', edge: -1, lane: -1, occupied: false };
      vehicles.push(v); bodies.set(id, { v, route: o.route, at: 0, pace: o.pace ?? 7, kx: 0, kz: 0, spin: 0 }); return id;
    },
    remove: (id) => { const i = vehicles.findIndex((v) => v.id === id); if (i >= 0) vehicles.splice(i, 1); bodies.delete(id); },
    knock: (id, jx, jz, px, pz) => { const b = bodies.get(id); if (!b) return; const m = VEHICLE_SIZE[b.v.kind].mass || 90; b.kx += jx / m; b.kz += jz / m; b.spin += ((px - b.v.x) * jz - (pz - b.v.z) * jx) / (m * b.v.length * b.v.length * 0.11); },
    step: (dt) => {
      for (const b of bodies.values()) {
        const v = b.v; let speed = 0;
        if (b.route && b.at < b.route.length - 5) {
          const r = b.route, dx = r[b.at + 3] - v.x, dz = r[b.at + 5] - v.z, d = Math.hypot(dx, dz); speed = b.pace;
          if (d < speed * dt + 0.05) b.at += 3; else { v.heading = Math.atan2(dx, -dz); v.x += (dx / d) * speed * dt; v.z += (dz / d) * speed * dt; }
        }
        const drag = Math.max(0, 1 - 7 * dt / (Math.hypot(b.kx, b.kz) + 1e-6)); v.x += b.kx * dt; v.z += b.kz * dt; v.heading += b.spin * dt; b.kx *= drag; b.kz *= drag; b.spin *= Math.exp(-3 * dt);
        v.speed = speed; v.braking = speed === 0; v.y = host.map.ground(v.x, v.z, v.y).y;
      }
    },
  };
}

/** Only the people the game asks for, standing where they were put. Stands in for `src/sim/people`. */
export function createQuietPeople(host: SystemHost): PeopleSystem {
  const peds: Ped[] = []; let next = 1;
  return {
    peds, step: () => {}, reset: () => {},
    spawn: (p) => { const id = next++; peds.push({ id, x: p.x, y: host.map.ground(p.x, p.z, host.cab.y).y, z: p.z, heading: p.heading, speed: 0, anim: p.anim, look: id * 7919, character: p.character ?? '', phase: 0, hailing: p.hailing ?? false }); return id; },
    set: (id, p) => { const q = peds.find((k) => k.id === id); if (q) Object.assign(q, p); },
    remove: (id) => { const i = peds.findIndex((k) => k.id === id); if (i >= 0) peds.splice(i, 1); },
  };
}
