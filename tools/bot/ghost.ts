/** The same world with a cab that has no body: it rolls and steers, but nothing is solid. About thirty times faster, for sweeping the whole year. */
import { cabKit, NO_INPUT, wrapAngle, type CabInput, type CabState, type GroundHit, type PeopleSystem, type SimEvents, type SimWorld, type SystemHost, type TrafficSystem } from '../../src/contracts';
import { createClock, setClock, stepClock } from '../../src/sim/clock';
import { EventQueue } from '../../src/sim/events';
import { createRng } from '../../src/sim/rng';
import { createQuietPeople, createQuietTraffic } from '../../src/sim/stubs';
import { steerLock } from '../../src/sim/vehicle/steering';
import { Weather } from '../../src/sim/weather';
import type { SimMap } from '../../src/contracts';

const TICK = 1 / 60;
/** Loading a save makes a new world; its luck should not start over. */
let births = 0;
/** `rough` is how often, in events a minute, something goes bang. */
export function createGhostWorld(o: { map: SimMap; seed: number; rough: number }): SimWorld {
  const { map } = o, rng = createRng(o.seed).fork(`ghost ${births++}`), clock = createClock(), events = new EventQueue(), weather = new Weather('cloudy', clock, createRng(o.seed)), density = { traffic: 0, people: 0 };
  const cab: CabState = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, susp: [0, 0, 0, 0], vx: 0, vy: 0, vz: 0, speed: 0, yawRate: 0, steerAngle: 0, wheelSpin: [0, 0, 0, 0], slip: 0, throttle: 0, brake: 0, handbrake: false, gear: 'D', surface: 1, airborne: false, edge: -1, forHire: true, indicator: 0, hazards: false, headlights: false, horn: false, savoy: false, boost: 1, battery: 1, damage: 0, dirt: 0, doorsOpen: 0, comfort: 1, gLong: 0, gLat: 0 };
  const hit: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, surface: 1, edge: -1 }; let tick = 0, street = -1;
  const host: SystemHost = { map, seed: o.seed, get tick() { return tick; }, get time() { return tick * TICK; }, clock, weather: weather.state, cab, density, emit: events.emit };
  const traffic: TrafficSystem = createQuietTraffic(host), people: PeopleSystem = createQuietPeople(host);
  const feel = (): void => { map.ground(cab.x, cab.z, cab.y, hit); cab.y = hit.y; cab.surface = hit.surface; cab.edge = hit.edge; const e = map.graph.edges[hit.edge]; if (e && e.name > 0 && e.name !== street) { street = e.name; events.emit('street', { name: map.graph.names[e.name], borough: map.graph.boroughs[e.borough] ?? '', postcode: e.postcode, edge: e.id }); } };
  const place = (x: number, z: number, heading: number): void => { const n = map.graph.nearestEdge(x, z); Object.assign(cab, { x, z, heading: wrapAngle(heading), speed: 0, vx: 0, vz: 0, yawRate: 0, gLong: 0, gLat: 0, y: n ? map.graph.edges[n.edge].pts[1] : map.terrain(x, z) }); feel(); };
  place(0, 0, 0);
  const kit = cabKit(cab);
  let lastInput: CabInput = NO_INPUT;
  const switches = (i: CabInput): void => {
    if (i.toggleMirror && !lastInput.toggleMirror) events.emit('cabAction', { action: 'mirror', active: kit.mirrorUp = !kit.mirrorUp });
    if (i.toggleHeadlights && !lastInput.toggleHeadlights) events.emit('cabAction', { action: 'lights', active: kit.lightsOff = !kit.lightsOff });
    if (i.heat && !lastInput.heat) kit.heat = !kit.heat;
    kit.redButton = !!i.jump && !lastInput.jump;
    const press = !!i.brassHorn && !!kit.fittings?.brassHorn;
    const brass = press && (lastInput.brassHorn ? !!kit.brassHorn : kit.brassSeal === 'open');
    if (press && !lastInput.brassHorn && !brass) events.emit('brassSealed', { spent: kit.brassSeal === 'spent' });
    if (!!kit.brassHorn !== brass) events.emit('cabAction', { action: 'brassHorn', active: kit.brassHorn = brass });
    if (i.savoy && !lastInput.savoy) events.emit('savoyTurn', { seconds: 3 });
    lastInput = i;
  };
  const bang = (): void => { const k = rng.int(0, 7); if (k < 3) events.emit('bump', { g: 0.6 }); else if (k === 3) events.emit('collision', { impulse: 3000 + rng() * 9000, with: 'solid', id: 0, x: cab.x, z: cab.z }); else if (k === 4) events.emit('nearMiss', { kind: 'vehicle', distance: 0.2, speed: 9 }); else if (k === 5) events.emit('savoyTurn', { seconds: 3 }); else if (o.rough > 2 && k === 6) events.emit('speedCamera', { mph: 41, limitMph: 20 }); else if (o.rough > 2 || rng() < 0.3) events.emit('redLight', { signal: rng.int(0, 40) }); cab.comfort = Math.max(0, cab.comfort - 0.1); };
  return {
    map, clock, weather: weather.state, cab, tuning: { power: 1, grip: 1, brakes: 1, suspension: 1, boost: 1 }, density,
    get tick() { return tick; }, get time() { return tick * TICK; }, get vehicles() { return traffic.vehicles; }, get peds() { return people.peds; },
    signal: (g, p) => traffic.signal(g, p),
    step(i: CabInput = NO_INPUT) {
      switches(i); tick++; stepClock(clock, TICK); if (tick % 6 === 0) weather.step(TICK * 6, (distance) => events.emit('thunder', { distance }));
      const c = cab, u = c.speed, slow = i.brake * 9 + (i.handbrake ? 5 : 0) + 0.2; let v = u + i.throttle * 6 * (i.reverse ? -1 : 1) * TICK; v = v > 0 ? Math.max(0, v - slow * TICK) : Math.min(0, v + slow * TICK);
      c.steerAngle += (i.steer * steerLock(Math.abs(u), 1) - c.steerAngle) * 0.25; c.yawRate = (v / 2.99) * Math.tan(c.steerAngle); c.heading = wrapAngle(c.heading + c.yawRate * TICK); c.speed = v; c.vx = Math.sin(c.heading) * v; c.vz = -Math.cos(c.heading) * v; c.x += c.vx * TICK; c.z += c.vz * TICK;
      c.gLong += ((v - u) / TICK / 9.81 - c.gLong) * 0.15; c.gLat = (v * c.yawRate) / 9.81; const fuss = Math.max(0, Math.abs(c.gLong) - 0.25) + Math.max(0, Math.abs(c.gLat) - 0.3); c.comfort = Math.max(0, Math.min(1, c.comfort + ((1 - c.comfort) / 45 - fuss * 0.35) * TICK));
      if (tick % 45 === 0) { if (c.gLong < -0.5) events.emit('hardBrake', { g: -c.gLong }); if (Math.abs(c.gLat) > 0.5) events.emit('hardCorner', { g: Math.abs(c.gLat) }); }
      if (tick % 6 === 0 && Math.abs(v) > 0.2) feel(); if (Math.abs(v) > 3 && rng() < (o.rough / 60) * TICK) bang(); if (i.toggleLight) c.forHire = !c.forHire; c.horn = i.horn; c.dirt = Math.min(1, c.dirt + Math.abs(v) * 1e-7);
      traffic.step(TICK, people.peds); events.flush();
    },
    on: <K extends keyof SimEvents>(k: K, fn: (e: SimEvents[K]) => void) => events.on(k, fn), setWeather: (p, s) => weather.set(p, s), setClock: (c) => setClock(clock, c), placeCab: place,
    spawnPed: (p) => people.spawn(p), setPed: (id, p) => people.set(id, p), removePed: (id) => people.remove(id), spawnVehicle: (v) => traffic.spawn(v), removeVehicle: (id) => traffic.remove(id),
  };
}
