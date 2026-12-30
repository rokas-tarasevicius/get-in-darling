import type { CabAssists, CabInput, CabTuning, Clock, Heading, PeopleSystem, Ped, SimMap, SimWorld, SystemHost, TrafficSystem, Vehicle, WeatherPreset } from '../contracts';
import { cabKit } from '../contracts';
import { createClock, setClock, stepClock } from './clock';
import { EventQueue } from './events';
import { createRng } from './rng';
import { createQuietPeople, createQuietTraffic } from './stubs';
import { Cab } from './vehicle/cab';
import { Watcher } from './watch';
import { StreetCast } from './setpieces/cast';
import { Programme } from './setpieces';
import { Weather } from './weather';
import { River } from './river';

export const TICK = 1 / 60;

export interface WorldOptions {
  map: SimMap; /** The same seed and the same input always give the same drive. */ seed?: number;
  clock?: Partial<Clock>; weather?: WeatherPreset; tuning?: Partial<CabTuning>; assists?: Partial<CabAssists>; density?: Partial<SimWorld['density']>;
  /** Where the cab starts. Defaults to the first cab shelter, rank or place on the map. */ cab?: { x: number; z: number; heading: Heading };
  /** Plug-in points: `createTraffic` from `src/sim/traffic`, `createPeople` from `src/sim/people`. Without them the streets are empty but signals still change. */
  traffic?: (host: SystemHost) => TrafficSystem; people?: (host: SystemHost) => PeopleSystem;
}

export function createSimWorld(o: WorldOptions): SimWorld & { readonly assists: CabAssists } {
  const { seed = 1 } = o, rng = createRng(seed), clock = createClock(o.clock), weather = new Weather(o.weather ?? 'cloudy', clock, rng.fork('weather')), events = new EventQueue();
  const streets = new Programme(o.map, clock), map = streets.map;
  const tuning: CabTuning = { power: 1, grip: 1, brakes: 1, suspension: 1, boost: 1, ...o.tuning }, assists: CabAssists = { steering: 0.7, stability: 0.7, braking: 0, lane: 0, ...o.assists };
  const density = { traffic: 1, people: 1, ...o.density };
  let tick = 0, traffic!: TrafficSystem, people!: PeopleSystem;
  const cab = new Cab({ map, weather: weather.state, tuning, assists, events, traffic: () => traffic });
  const start = o.cab ?? (map.places.find((p) => p.kind === 'shelter') ?? map.places.find((p) => p.kind === 'rank') ?? map.places[0])?.stop ?? { x: 0, z: 0, heading: 0 };
  cab.place(start.x, start.z, start.heading);
  const host: SystemHost = { map, streetRules: streets, seed, get tick() { return tick; }, get time() { return tick * TICK; }, clock, weather: weather.state, cab: cab.state, density, emit: events.emit };
  const cast = new StreetCast(host, streets, weather); cast.sky();
  const river = new River({ clock, weather: weather.state, cab: cab.state, seed, emit: events.emit, blast: () => streets.blast });
  const watcher = new Watcher(map, cab.state, clock, weather.state, events);
  traffic = (o.traffic ?? createQuietTraffic)(host); people = (o.people ?? createQuietPeople)(host);

  let switches = 0, police = 0, hoot = 0;
  return {
    map, streets, river, clock, weather: weather.state, cab: cab.state, tuning, assists,
    get density() { return density; }, set density(d) { Object.assign(density, d); }, // the systems hold on to this object
    get tick() { return tick; }, get time() { return tick * TICK; },
    get vehicles(): readonly Vehicle[] { return traffic.vehicles; }, get peds(): readonly Ped[] { return people.peds; },
    signal: (g, p) => traffic.signal(g, p), pedSignal: (c) => traffic.pedSignal(c),
    step(input: CabInput) {
      tick++;
      stepClock(clock, TICK);
      const bell=streets.step(TICK,cab.state);
      if(bell) events.emit('bridgeBell',{id:bell});
      cast.sky();
      weather.step(TICK, (distance) => events.emit('thunder', { distance }));
      const c = cab.state, kit = cabKit(c), down = (input.heat ? 1 : 0) | (input.jump ? 2 : 0), pressed = down & ~switches;
      switches = down;
      if (pressed & 1) kit.heat = !kit.heat;
      kit.redButton = !!(pressed & 2);
      if (kit.lightsOff && !kit.darkRequested && Math.abs(c.speed) > 1 && tick >= hoot) {
        hoot = tick + 120;
        const close = traffic.vehicles.filter((v) => Math.hypot(c.x - v.x, c.z - v.z, c.y - v.y) < 35);
        const patrol = close.find((v) => v.kind === 'police'), v = patrol ?? close[0];
        if (v) events.emit('horn', { vehicle: v.id, x: v.x, z: v.z, seconds: 0.8, why: 'anger' });
        if (patrol) { police = 240; kit.lightsOff = false; events.emit('unlit', {}); }
      }
      if (police > 0) { police--; input = { ...input, throttle: 0, brake: 1, handbrake: Math.abs(c.speed) < 1, boost: false }; }
      const brass=streets.brass(!!(input.brassHorn && kit.fittings?.brassHorn),c,spent=>events.emit('brassSealed',{spent}));
      if(input.brassHorn && !brass) input={...input,brassHorn:false};
      cab.step(TICK, input);
      traffic.step(TICK, people.peds);
      if (streets.lift?.angle) for (const v of traffic.vehicles) streets.lift.carry(v,map);
      people.step(TICK, traffic);
      cast.update(traffic,people);
      river.step(TICK);
      watcher.step(TICK, traffic, people.peds);
      events.flush();
    },
    on: (k, fn) => events.on(k, fn),
    setWeather: (p, seconds) => weather.set(p, seconds),
    setClock(c) { setClock(clock, c); streets.update(); cast.sky(); river.reset(); },
    placeCab(x, z, heading, y) { switches = police = hoot = 0; cab.place(x, z, heading, y); watcher.reset(); cast.clear(traffic,people); traffic.reset(); people.reset(); river.reset(); },
    spawnPed: (p) => people.spawn(p), setPed: (id, p) => people.set(id, p), removePed: (id) => people.remove(id),
    spawnVehicle: (v) => traffic.spawn(v), removeVehicle: (id) => traffic.remove(id), sendVehicle: (id, route) => traffic.send?.(id, route) ?? false, vehicleRoute: (id) => traffic.routeOf?.(id) ?? null,
  };
}
