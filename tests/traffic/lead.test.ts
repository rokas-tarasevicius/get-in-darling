import { beforeAll, describe, expect, it } from 'vitest';
import { NO_INPUT, type SimMap } from '../../src/contracts';
import { Pilot, TEMPERS } from '../../src/game/pilot';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { createPeople } from '../../src/sim/people';
import { createTraffic } from '../../src/sim/traffic';
import { boxGap } from '../../src/sim/traffic/geom';
import { createSimWorld } from '../../src/sim/world';
import type { Rig } from './rig';

/** "Follow that cab!" Another cab with its light off, or a bus, that the player can keep in sight for a whole ride. */
describe('a vehicle to follow', () => {
  let town: SimMap; beforeAll(async () => { town = await loadSimMap(fileSource()); });
  type P = readonly [number, number]; const PRINCE_CONSORT: P = [-3480, 562], SLOANE: P = [-2015, 1350], SOHO: P = [-304, -1297], WATERLOO: P = [1162, 48], DIALS: P = [152, -839];
  /** The player with the game's own pilot at the wheel, and somebody sent out in front of them the way a ride does it. */
  const chase = (from: P, to: P, o: { seed?: number; density?: number; minutes?: number; bus?: string } = {}) => {
    let t!: Rig['traffic']; const g = town.graph, a = g.nearestEdge(from[0], from[1])!, b = g.nearestEdge(to[0], to[1])!, e = g.edges[a.edge], r = g.route({ edge: a.edge, t: a.t }, { edge: b.edge, t: b.t }, 'cab')!, h = Math.atan2(r.pts[3] - r.pts[0], r.pts[2] - r.pts[5]); expect(e).toBeTruthy();
    const w = createSimWorld({ map: town, seed: o.seed ?? 1, cab: { x: r.pts[0], z: r.pts[2], heading: h }, clock: { month: 8, day: 30, minutes: o.minutes ?? 1220 }, density: { traffic: o.density ?? 1, people: process.env.SOAK ? 0.6 : 0 }, people: createPeople, traffic: (k) => (t = createTraffic(k) as unknown as Rig['traffic']) });
    let i = 0, run = 0; while (run < 32) { i += 3; run += Math.hypot(r.pts[i] - r.pts[i - 3], r.pts[i + 2] - r.pts[i - 1]); } const line = r.pts.slice(i), end = { x: line[line.length - 3], z: line[line.length - 1] };
    const pilot = new Pilot(w, TEMPERS.calm); pilot.go({ edge: b.edge, t: b.t }, end); const id = w.spawnVehicle({ kind: o.bus ? 'bus' : 'cab', x: line[0], z: line[2], heading: h, route: line, pace: 8.2, lead: true, ...(o.bus ? { label: o.bus } : {}) }), c = t.cars.find((k) => k.id === id)!;
    /** One tick at the wheel. Whoever follows somebody stays behind them. */
    let told = -1; const drive = (): void => {
      // A bus has a way of its own: we make for a point on it some way ahead of the bus.
      if (o.bus && Math.floor(w.time) !== told && Math.hypot(c.x - end.x, c.z - end.z) > 70) { told = Math.floor(w.time); const p = w.vehicleRoute!(id); if (p) { let k = 0, far = 0, best = Infinity; for (let q = 0; q < p.length; q += 3) { const d = Math.hypot(p[q] - c.x, p[q + 2] - c.z); if (d < best && q < 90) { best = d; k = q; } } while (k + 3 < p.length && far < 70) { k += 3; far += Math.hypot(p[k] - p[k - 3], p[k + 2] - p[k - 1]); } if (told % 4 === 0) pilot.go({ x: p[k], z: p[k + 2] }, { x: p[k], z: p[k + 2] }); } } else if (told >= 0 && Math.hypot(c.x - end.x, c.z - end.z) <= 70) { told = -2; pilot.go({ edge: b.edge, t: b.t }, end); }
      const i = pilot.drive(1 / 60), { cab } = w, dx = c.x - cab.x, dz = c.z - cab.z, d = Math.hypot(dx, dz), on = dx * Math.sin(cab.heading) - dz * Math.cos(cab.heading), room = d < 40 && !c.halt?.stopped && on < 0.5 * d; w.step(room || (d < 13 && !c.halt?.stopped) ? { ...i, throttle: 0, brake: Math.max(i.brake, 0.7) } : i); if (pilot.stalled > 40 && !room) pilot.lift(); };
    return { w, t, c, id, end, drive, metres: r.length, off: () => Math.hypot(c.x - w.cab.x, c.z - w.cab.z), left: () => Math.hypot(c.x - end.x, c.z - end.z) };
  };

  type Ride = [string, P, P, number, number, string?]; const SHORT: Ride[] = [['Soho Square to Seven Dials', SOHO, DIALS, 1, 0.4]], LONG: Ride[] = [['Prince Consort Road to Sloane Square', PRINCE_CONSORT, SLOANE, 1, 1], ['Soho Square to Waterloo', SOHO, WATERLOO, 2, 1], ['Prince Consort Road to Sloane Square on the 360', PRINCE_CONSORT, SLOANE, 1, 0.8, '360  Elephant & Castle']];
  // Whole rides in full traffic: SOAK=1. Every other time a short one has to do.
  it.each(process.env.SOAK ? LONG : SHORT)('goes from %s by the law, with its light off, and pulls up there', (name, from, to, seed, density, bus) => {
    const { w, t, c, id, drive, metres, off, left } = chase(from, to, { seed, density, bus }); let far = 0, stops = 0, stood = 0, gone = 0, lost = 0, reds = 0, before = NaN, i = 0, parked = 0; expect(c.occupied).toBe(true);
    for (; i < 60 * 60 * 18 && parked < 180; i++) {
      drive(); far = Math.max(far, off()); if (c.halt?.kind === 'bus' && c.halt.ref !== stood) { stood = c.halt.ref; stops++; } gone = off() > 130 ? gone + 1 / 60 : 0; lost = Math.max(lost, gone); parked = c.halt?.stopped && c.halt.stay === Infinity ? parked + 1 : 0;
      const seg = c.plan[0], next = c.plan[1]?.link, on = seg.lane && next && next.signal >= 0 ? seg.len - c.s - c.nose : NaN; if (before > 0 && on <= 0 && w.signal(next!.signal, next!.phases[0]) === 'red') reds++; before = on;
    }
    console.log(`${name}: ${(metres / 1000).toFixed(1)} km in ${(i / 60).toFixed(0)} s, never more than ${far.toFixed(0)} m away (${lost.toFixed(0)} s beyond 130), ${left().toFixed(1)} m from the stop${bus ? `, ${stops} bus stops on the way` : ''}`);
    expect(t.cars).toContain(c); expect(parked, 'pulled up at the end').toBeGreaterThanOrEqual(180); expect(left()).toBeLessThan(16); expect(c.indicator).toBe(2); expect(c.occupied).toBe(true); expect(reds).toBe(0); if (!bus) expect(lost, 'seconds out of sight').toBeLessThan(7);
    w.removeVehicle(id); expect(w.vehicles.some((v) => v.id === id)).toBe(false);
  }, 900_000);

  it('waits when the player is held up, and goes on when they are there again', () => {
    const { w, c, drive, off } = chase(SOHO, WATERLOO, { seed: 3, density: 0.3 }); for (let i = 0; i < 60 * 60; i++) w.step({ ...NO_INPUT, brake: 1 }); const x = c.x, z = c.z; console.log(`after a minute it is ${off().toFixed(0)} m away, ${c.halt ? 'at the kerb' : 'in the road'}`); expect(off()).toBeGreaterThan(40); expect(off()).toBeLessThan(130);
    for (let i = 0; i < 60 * 60; i++) drive(); expect(Math.hypot(c.x - x, c.z - z)).toBeGreaterThan(60); expect(off()).toBeLessThan(110);
  }, 600_000);

  it('is the same one when it is sent on from where it waited', () => {
    const { w, c, id } = chase(SOHO, WATERLOO, { seed: 4, density: 0 }), look = `${c.variant} ${c.colour}`, half = town.graph.route({ x: c.x, z: c.z }, { x: -160, z: -1026 }, 'cab', { heading: c.heading })!; expect(w.sendVehicle!(id, half.pts)).toBe(true); const way = w.vehicleRoute!(id)!; expect(Math.hypot(way[way.length - 3] - half.pts[half.pts.length - 3], way[way.length - 1] - half.pts[half.pts.length - 1])).toBeLessThan(120);
    const until = (done: () => boolean): void => { for (let i = 0; i < 60 * 200 && !done(); i++) { if (i % 30 === 0) w.placeCab(c.x - Math.sin(c.heading) * 24, c.z + Math.cos(c.heading) * 24, c.heading); w.step(NO_INPUT); } }; until(() => !!c.halt?.stopped); expect(c.halt?.stay).toBe(Infinity);
    const { x, z } = c, on = town.graph.route({ x, z }, { x: WATERLOO[0], z: WATERLOO[1] }, 'cab', { heading: c.heading })!; expect(w.sendVehicle!(id, on.pts)).toBe(true); until(() => Math.hypot(c.x - x, c.z - z) > 60);
    expect(Math.hypot(c.x - x, c.z - z)).toBeGreaterThan(60); expect(`${c.variant} ${c.colour}`).toBe(look); expect(w.sendVehicle!(999999, on.pts)).toBe(false);
  }, 600_000);

  it('a bus does not shuffle for ever at a stop where something stands at the kerb', () => {
    let t!: Rig['traffic']; const w = createSimWorld({ map: town, seed: 1, cab: { x: -2200, z: 1345, heading: 1.7 }, density: { traffic: 0, people: 0 }, traffic: (h) => (t = createTraffic(h) as unknown as Rig['traffic']) }), r = town.graph.route({ x: -2230, z: 1350 }, { x: SLOANE[0], z: SLOANE[1] }, 'cab')!;
    const id = w.spawnVehicle({ kind: 'bus', x: r.pts[0], z: r.pts[2], heading: 0, route: r.pts, pace: 8.2, lead: true, label: '360  Elephant & Castle' }), c = t.cars.find((k) => k.id === id)!, street = (): string => town.graph.names[town.graph.edges[c.edge]?.name] ?? ''; let i = 0, stood = 0;
    for (; i < 60 * 90 && street() !== 'Sloane Square'; i++) { if (i % 60 === 0) w.placeCab(c.x - 26 * Math.sin(c.heading), c.z + 26 * Math.cos(c.heading), c.heading); w.step({ ...NO_INPUT, brake: 1 }); if (c.halt?.kind === 'bus' && c.halt.stopped) stood++; } console.log(`through Symons Street in ${(i / 60).toFixed(0)} s, ${(stood / 60).toFixed(0)} of them at the stop`); expect(stood).toBeGreaterThan(120); expect(i).toBeLessThan(60 * 90);
  }, 600_000);

  it('a bus says where it is going', () => { const w = createSimWorld({ map: town, traffic: createTraffic, density: { traffic: 0, people: 0 }, cab: { x: SOHO[0], z: SOHO[1], heading: 0 } }), id = w.spawnVehicle({ kind: 'bus', x: w.cab.x + 30, z: w.cab.z, heading: 0, lead: true, label: '452  Vauxhall' }); expect(w.vehicles.find((v) => v.id === id)!.label).toBe('452  Vauxhall'); });

  it('a bus takes the streets of its route, not the short way', () => {
    const { w, id, t } = chase(PRINCE_CONSORT, SLOANE, { density: 0, bus: '360  Elephant & Castle' }), c = t.cars.find((k) => k.id === id)!, names = new Set(c.way!.map((d) => town.graph.names[town.graph.edges[d >> 1].name])); expect(names).toContain('Exhibition Road'); expect(names).toContain('Symons Street'); expect(names).not.toContain('Queen\'s Gate'); expect(c.busRoute).toBeGreaterThanOrEqual(0); expect(Math.hypot(c.x - w.cab.x, c.z - w.cab.z), 'not on top of the player').toBeGreaterThan(30); for (let i = 0; i < 60 * 12; i++) w.step({ ...NO_INPUT, brake: 1 }); expect(c.edge).toBeGreaterThanOrEqual(0); expect(c.stall, 'on its way').toBeLessThan(11); const empty = w.spawnVehicle({ kind: 'cab', x: w.cab.x + 40, z: w.cab.z, heading: 0, vacant: true }); expect(w.vehicles.find((v) => v.id === empty)!.occupied).toBe(false);
  });
});

describe('a skip in the road', () => {
  it('is something everybody gets round', async () => {
    const town = await loadSimMap(fileSource()); let t!: Rig['traffic'];
    const w = createSimWorld({ map: town, seed: 4, cab: town.place('british-museum').stop, clock: { month: 4, day: 20, minutes: 660 }, density: { traffic: 0, people: 0 }, traffic: (h) => (t = createTraffic(h) as unknown as Rig['traffic']) });
    const skip = w.streets!.active.find((p) => p.kind === 'skip' && p.id === 'skip-clerkenwell')!, net = t.net, lane = town.graph.edges[skip.edge].lanes.map((id) => net.lane(id)).find((l) => Math.abs(l.path.lateral(skip.x, skip.z, l.path.project(skip.x, skip.z, l.len / 2, l.len, l.len))) < 2)!, at = lane.path.project(skip.x, skip.z, lane.len / 2, lane.len, lane.len);
    const p = lane.path.at(Math.min(lane.len, at + 65), { x: 0, y: 0, z: 0, h: 0, i: 0 }); w.placeCab(p.x + Math.cos(p.h) * 3.4, p.z + Math.sin(p.h) * 3.4, p.h + Math.PI); t.cars.length = 0;
    const still = { ...NO_INPUT, brake: 1, handbrake: true }; for (const kind of ['cab', 'van'] as const) {
      const c = t.fleet.make(kind); c.place(lane, 12, 0, 6); t.cars.push(c); let round = -1, near = 9; for (let i = 0; i < 60 * 40 && round < 0; i++) { w.step(still); near = Math.min(near, boxGap(c.x, c.z, c.heading, c.hl, c.hw, skip.x, skip.z, skip.heading, skip.depth / 2, skip.width / 2)); if ((skip.x - c.x) * Math.sin(p.h) - (skip.z - c.z) * Math.cos(p.h) < -skip.depth * 1.5 - 1.5 * c.length) round = i / 60; }
      expect(round, `seconds for the ${kind} to get past`).toBeGreaterThan(0); expect(near, `${kind} to skip`).toBeGreaterThan(0.1);
    }
  });
});
