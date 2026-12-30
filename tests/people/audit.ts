import { NO_INPUT, wrapAngle, type CabInput, type Clock, type SimMap, type Solid, type TrafficSystem, type WeatherPreset } from '../../src/contracts';
import { createPeople, type Crowd } from '../../src/sim/people';
import { Do, Job, type Person } from '../../src/sim/people/person';
import { inRing } from '../../src/sim/traffic/geom';
import { createClock } from '../../src/sim/clock';
import { createRng } from '../../src/sim/rng';
import { createQuietTraffic } from '../../src/sim/stubs';
import { pointBox } from '../../src/sim/traffic/geom';
import { newCabState } from '../../src/sim/vehicle/cab';
import { Weather } from '../../src/sim/weather';
import { createSimWorld } from '../../src/sim/world';
import type { SimEvents, SystemHost } from '../../src/contracts';

export interface Setup { map: SimMap; seed?: number; clock?: Partial<Clock>; weather?: WeatherPreset; people?: number; cab?: { x: number; z: number; heading: number }; traffic?: (h: SystemHost) => TrafficSystem }
/** A world with the real people in it, and a way to look inside their heads. */
export const town = (o: Setup) => { let crowd!: Crowd, host!: SystemHost; const world = createSimWorld({ map: o.map, seed: o.seed ?? 1, clock: { month: 6, day: 4, minutes: 1230, ...o.clock }, weather: o.weather ?? 'cloudy', density: { people: o.people ?? 1 }, cab: o.cab, traffic: o.traffic, people: (h) => { host = h; return (crowd = createPeople(h) as Crowd); } }); return { world, crowd, host }; };
export type Town = ReturnType<typeof town>;

/** The solid someone's middle is in, if any. */
export const solidAt = (map: SimMap, x: number, y: number, z: number): Solid | undefined => map.solidsNear(x, z, 0.01).find((s) => s.minY < y + 1.6 && s.maxY > y + 0.35 && inRing(s.ring, x, z));
const seen = (t: Town, x: number, z: number): boolean => { const c = t.world.cab; return Math.hypot(x - c.x, z - c.z) < 105 && !t.crowd.road.sight.blocked(c.x, c.z, x, z); };

export interface Report {
  ticks: number; ms: number; worst: number; people: number; fewest: number; inSolid: string[]; inRoad: string[]; jumps: string[]; spins: number; flicker: number; popped: string[]; vanished: string[]; close: number; pairs: string[]; stuck: string[]; stuckMost: number; /** Furthest and fastest turn in one tick of anyone not leaping: shows that the checks can see. */ step: number; turn: number; /** Share of walking time spent going more than 60 degrees away from where they are facing. */ crab: number; anims: Record<string, number>; doing: Record<string, number>;
}
/** Runs the town and writes down everything that should not happen. `each` may move the cab before every tick. */
export const audit = (t: Town, seconds: number, each?: (tick: number) => void, input: CabInput = NO_INPUT): Report => {
  const { world, crowd } = t, { map } = world, r: Report = { ticks: 0, ms: 0, worst: 0, people: 0, fewest: Infinity, inSolid: [], inRoad: [], jumps: [], spins: 0, flicker: 0, popped: [], vanished: [], close: 0, pairs: [], stuck: [], stuckMost: 0, step: 0, turn: 0, crab: 0, anims: {}, doing: {} };
  const was = new Map<number, { x: number; z: number; h: number; a: string; since: number; p: Person }>(); let first = true, walked = 0;
  const say = (l: string[], p: Person, more = ''): void => { if (l.length < 400) l.push(`t${world.tick} #${p.id} ${Do[p.doing]}/${Job[p.job]} ${p.anim} at ${p.x.toFixed(2)},${p.z.toFixed(2)} ${more}`); };
  for (let i = 0; i < seconds * 60; i++) {
    each?.(i); const step = crowd.step.bind(crowd); let ms = 0; crowd.step = (dt, tr) => { const t0 = performance.now(); step(dt, tr); ms = performance.now() - t0; }; world.step(input); crowd.step = step; if (i > 30) { r.ms += ms; if (ms > r.worst) r.worst = ms; r.ticks++; }
    r.people += crowd.people.length; r.fewest = Math.min(r.fewest, crowd.people.length);
    for (const p of crowd.people) {
      const o = was.get(p.id), leap = p.scared, d = o ? Math.hypot(p.x - o.x, p.z - o.z) : 0;
      if (o) {
        if (!leap && d > 0.01) { walked++; if (Math.abs(wrapAngle(Math.atan2(p.x - o.x, o.z - p.z) - p.heading)) > 1.05) r.crab++; }
        if (!leap) { r.step = Math.max(r.step, d); r.turn = Math.max(r.turn, Math.abs(wrapAngle(p.heading - o.h))); }
        if (d > (leap ? 0.19 : 0.07)) say(r.jumps, p, `moved ${d.toFixed(2)}`); if (Math.abs(wrapAngle(p.heading - o.h)) > (leap ? 0.2 : 0.075)) r.spins++;
        if (p.anim !== o.a) { if (world.tick - o.since < 29 && !leap && p.anim !== 'enter' && p.anim !== 'exit') r.flicker++; o.a = p.anim; o.since = world.tick; } o.x = p.x; o.z = p.z; o.h = p.heading;
      } else { if (!first && seen(t, p.x, p.z) && p.anim !== 'exit') say(r.popped, p); was.set(p.id, { x: p.x, z: p.z, h: p.heading, a: p.anim, since: world.tick - 60, p }); }
      if (i % 5 === p.id % 5) {
        const s = solidAt(map, p.x, p.y, p.z); if (s) say(r.inSolid, p, `in ${s.kind} ${s.id}`);
        if (p.doing !== Do.Cross && p.doing !== Do.Door && !p.scared && !p.drunk && p.job !== Job.Game && p.y - 1.4 < map.terrain(p.x, p.z)) { const g = map.surface(p.x, p.z); if (g >= 1 && g <= 4 && map.surface(p.x + 0.3, p.z) < 5 && map.surface(p.x - 0.3, p.z) < 5 && map.surface(p.x, p.z + 0.3) < 5 && map.surface(p.x, p.z - 0.3) < 5) say(r.inRoad, p, `on ${p.way?.kind} ${p.way?.id} s ${p.s.toFixed(1)} of ${p.way?.s1.toFixed(1)} v ${p.v.toFixed(1)}${p.lead ? ' with ' + p.lead.id : ''}${p.exit ? ' to cross' : ''}`); }
        r.stuckMost = Math.max(r.stuckMost, p.stuck); if (p.stuck > 5 && i % 60 === p.id % 5) say(r.stuck, p, `for ${p.stuck.toFixed(1)} s, wants ${p.wx.toFixed(2)},${p.wz.toFixed(2)} on ${p.way?.kind} ${p.way?.id} s ${p.s.toFixed(1)} v ${p.v.toFixed(1)}`);
      }
    }
    if (i % 20 === 0) for (let a = 0; a < crowd.people.length; a++) for (let b = a + 1; b < crowd.people.length; b++) { const p = crowd.people[a], q = crowd.people[b]; if (Math.abs(p.x - q.x) < 0.28 && Math.abs(p.z - q.z) < 0.28 && Math.hypot(p.x - q.x, p.z - q.z) < 0.28 && Math.abs(p.y - q.y) < 1.5) { r.close++; say(r.pairs, p, `${Math.hypot(p.x - q.x, p.z - q.z).toFixed(2)} m from #${q.id} ${Do[q.doing]}/${Job[q.job]} ${q.anim}${p.lead === q || q.lead === p ? ' together' : ''} speeds ${p.speed.toFixed(2)} ${q.speed.toFixed(2)}`); } }
    for (const [id, o] of was) if (!o.p.live) { if (seen(t, o.x, o.z) && o.a !== 'enter') say(r.vanished, o.p); was.delete(id); }
    first = false;
  }
  for (const p of crowd.people) { r.anims[p.anim] = (r.anims[p.anim] ?? 0) + 1; const k = `${Do[p.doing]}/${Job[p.job]}`; r.doing[k] = (r.doing[k] ?? 0) + 1; }
  r.people /= seconds * 60; r.ms /= r.ticks; r.crab /= Math.max(1, walked); return r;
};
/** One line for each person in a list of complaints: when it started, how often, and where. */
export const who = (l: string[]): string => { const m = new Map<string, [number, string]>(); for (const s of l) { const k = s.split(' ')[1], e = m.get(k); if (e) e[0]++; else m.set(k, [1, s]); } return [...m.values()].map(([n, s]) => `${n} x ${s}`).join('\n   '); };
export const brief = (r: Report): string => `${r.people.toFixed(0)} people (never under ${r.fewest}), ${r.ms.toFixed(3)} ms a tick, worst ${r.worst.toFixed(1)}; in solids ${r.inSolid.length}, in the road ${r.inRoad.length}, jumps ${r.jumps.length}, spins ${r.spins}, flicker ${r.flicker}, popped up ${r.popped.length}, vanished ${r.vanished.length}, pairs too close ${r.close}, longest stuck ${r.stuckMost.toFixed(1)} s, longest step ${r.step.toFixed(3)} m, fastest turn ${r.turn.toFixed(3)}, sidling ${(100 * r.crab).toFixed(1)}%`;

/** People with a cab that goes wherever the test puts it, whatever is in the way. */
export const stage = (o: Setup) => {
  const { map } = o, clock = createClock({ month: 6, day: 4, minutes: 1230, rate: 4, ...o.clock }), weather = new Weather(o.weather ?? 'cloudy', clock, createRng(9)), cab = newCabState(), events: [keyof SimEvents, SimEvents[keyof SimEvents]][] = [], density = { traffic: 1, people: o.people ?? 1 }; let tick = 0;
  if (o.cab) Object.assign(cab, o.cab); cab.y = map.ground(cab.x, cab.z, map.terrain(cab.x, cab.z)).y; cab.surface = map.surface(cab.x, cab.z);
  const host: SystemHost = { map, seed: o.seed ?? 1, get tick() { return tick; }, get time() { return tick / 60; }, clock, weather: weather.state, cab, density, emit: (k, e) => void events.push([k, e]) }, traffic = (o.traffic ?? createQuietTraffic)(host), crowd = createPeople(host) as Crowd;
  /** Moves the cab for one tick at a velocity over the ground and a spin, then everyone else. */
  const step = (vx = 0, vz = 0, spin = 0): void => {
    tick++; cab.x += vx / 60; cab.z += vz / 60; cab.heading = wrapAngle(cab.heading + spin / 60); cab.vx = vx; cab.vz = vz; cab.yawRate = spin; cab.speed = vx * Math.sin(cab.heading) - vz * Math.cos(cab.heading); cab.y = map.ground(cab.x, cab.z, cab.y).y; cab.surface = map.surface(cab.x, cab.z);
    traffic.step(1 / 60, crowd.peds); crowd.step(1 / 60, traffic);
  };
  /** Gap between the cab's box and the nearest person's middle. */
  const nearest = (): number => { let d = Infinity; for (const p of crowd.people) if (Math.abs(p.y - cab.y) < 2) d = Math.min(d, pointBox(p.x, p.z, cab.x, cab.z, cab.heading, 2.5, 0.98)); return d; };
  return { host, cab, clock, weather, traffic, crowd, events, step, nearest, map };
};
export type Stage = ReturnType<typeof stage>;
