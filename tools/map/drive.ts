/**
 * Drives round a district with traffic and people about and writes down where it went wrong: standing still for no reason, knocks against things that belong to the street, jolts, wheels off the road.
 *   node tools/run.mjs tools/map/drive.ts soho 12 [seed]      name, minutes
 */
import { Surface, type P2 } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { createPeople } from '../../src/sim/people';
import { createRng } from '../../src/sim/rng';
import { createDriver } from '../../src/sim/driver';
import { createTraffic } from '../../src/sim/traffic';
import { insideRing } from '../../src/sim/vehicle/collide';
import { createSimWorld } from '../../src/sim/world';

const AREAS: Record<string, [number, number, number]> = { soho: [-300, -1050, 600], mayfair: [-1300, -900, 650], westminster: [-200, 500, 700], city: [2700, -1100, 700], southbank: [1500, 200, 750], bloomsbury: [200, -2000, 700], marylebone: [-1900, -1900, 750], paddington: [-3300, -1500, 700], kensington: [-3200, 700, 800], shoreditch: [3300, -2300, 700], kingscross: [200, -3000, 600], chelsea: [-2000, 1700, 750], elephant: [2000, 1100, 700], towerhill: [3600, -700, 550], victoria: [-1200, 1000, 600] };
const [name = 'soho', minutes = '12', seed = '1'] = process.argv.slice(2), [X, Z, R] = AREAS[name]!;
const map = await loadSimMap(fileSource(process.env.BL_MAP ?? 'public/map')), g = map.graph, rng = createRng(+seed * 7919 + name.length), fence = map.playable.flatMap(({ x, z }) => [x, z]);
const edges = g.edges.filter((e) => { const k = Math.floor(e.pts.length / 6) * 3; return (e.cab || e.cabBack) && e.length > 25 && Math.hypot(e.pts[k]! - X, e.pts[k + 2]! - Z) < R && insideRing(fence, e.pts[k]!, e.pts[k + 2]!) && !e.tunnel; });
const world = createSimWorld({ map, seed: +seed, traffic: createTraffic, people: createPeople, clock: { minutes: +(process.env.AT ?? 660), month: 6, day: 12 } }), c = world.cab, pilot = createDriver(world, { hurry: .62 });
const at = (): string => { const e = g.nearestEdge(c.x, c.z, { hintY: c.y }); return `${c.x.toFixed(1)},${c.z.toFixed(1)} ${e ? g.names[g.edges[e.edge]!.name] || g.edges[e.edge]!.cls : '?'}`; };
const out: string[] = [], clock = (): string => `${Math.floor(world.time / 60)}:${String(Math.floor(world.time % 60)).padStart(2, '0')}`, say = (s: string): void => { out.push(`${name} ${clock()} ${s}`); };
let goal: P2 = { x: X, z: Z }, trips = 0, stuck = 0, still = 0, since = 0, drove = 0, off = 0, bumps = 0, hits = 0, lastHit = -9, px = c.x, pz = c.z, py = c.y, started = 0, far = 0, lastJolt = -9;
const aim = (): void => {
  for (let n = 0; n < 30; n++) { const e = edges[Math.floor(rng() * edges.length)]!, k = Math.floor(e.pts.length / 6) * 3, x = e.pts[k]!, z = e.pts[k + 2]!; if (Math.hypot(x - c.x, z - c.z) < 250) continue; const r = g.route({ x: c.x, y: c.y, z: c.z }, { edge: e.id, t: e.length / 2 }, 'cab', { heading: c.heading }); if (!r) { say(`NO ROUTE from ${at()} to ${x.toFixed(0)},${z.toFixed(0)} ${g.names[e.name]}`); continue; } goal = { x, z }; far = r.length; started = world.time; since = world.time; if (!pilot.goTo({ edge: e.id, t: e.length / 2 })) { say(`REFUSED to go from ${at()} to ${x.toFixed(0)},${z.toFixed(0)} ${g.names[e.name]}`); continue; } return; }
  say(`nowhere to go from ${at()}`);
};
const first = edges[Math.floor(rng() * edges.length)]!, h = Math.floor(first.pts.length / 6) * 3, d = first.cab ? 1 : -1; world.placeCab(first.pts[h]!, first.pts[h + 2]!, Math.atan2(d * (first.pts[h + 3]! - first.pts[h]!), -d * (first.pts[h + 5]! - first.pts[h + 2]!)));
world.on('collision', (e) => { const w = e as unknown as { kind?: string; with?: string; speed?: number; what?: string }; hits++; if (world.time - lastHit > 3) say(`HIT ${JSON.stringify(w).slice(0, 150)} at ${at()}`); lastHit = world.time; });
aim(); px = c.x; pz = c.z; py = c.y;
const DRIVE = new Set([Surface.Road, Surface.BusLane, Surface.CycleLane, Surface.Setts, Surface.Crossing]), end = +minutes * 60;
while (world.time < end) {
  world.step(pilot.drive()); const v = Math.hypot(c.x - px, c.z - pz); drove += v;
  if (v < 2 && Math.abs(c.y - py) > .07 && world.time - lastJolt > 2) { bumps++; lastJolt = world.time; say(`JOLT ${(c.y - py).toFixed(2)} m in a tick at ${at()}`); } px = c.x; pz = c.z; py = c.y;
  if (!DRIVE.has(map.ground(c.x, c.z, c.y + .3).surface)) { off++; if (off % 120 === 60) say(`OFF THE ROAD on ${Surface[map.ground(c.x, c.z, c.y + .3).surface]} at ${at()}`); }
  still = Math.abs(c.speed) < .25 ? still + 1 / 60 : 0;
  if (still > 75) { stuck++; const near = world.vehicles.filter((q) => Math.hypot(q.x - c.x, q.z - c.z) < 11).map((q) => `${q.kind} ${Math.hypot(q.x - c.x, q.z - c.z).toFixed(0)} m`); say(`STUCK 75 s at ${at()} heading ${(c.heading * 57.3).toFixed(0)}: ${pilot.why} ${pilot.status}, ${pilot.remaining.toFixed(0)} m to go [${near.slice(0, 4).join(', ')}]`); aim(); still = 0; }
  if (pilot.status === 'arrived') { trips++; aim(); still = 0; } else if (pilot.status === 'stuck' || pilot.status === 'idle') { stuck++; say(`${pilot.status.toUpperCase()} at ${at()} heading ${(c.heading * 57.3).toFixed(0)}, ${pilot.remaining.toFixed(0)} m from ${goal.x.toFixed(0)},${goal.z.toFixed(0)}: ${pilot.why}`); aim(); } else if (world.time - since > 240 + far / 2.2) { say(`GAVE UP after ${Math.round(world.time - started)} s, ${pilot.remaining.toFixed(0)} m from ${goal.x.toFixed(0)},${goal.z.toFixed(0)} (${far.toFixed(0)} m route), at ${at()}: ${pilot.why}`); aim(); }
}
console.log(out.join('\n')); console.log(`== ${name}: ${minutes} min, ${(drove / 1000).toFixed(1)} km, ${trips} trips, ${hits} knocks, ${stuck} times stuck, ${bumps} jolts, ${(off / 60).toFixed(0)} s off the road, ${(process.uptime()).toFixed(0)} s to work out`);
