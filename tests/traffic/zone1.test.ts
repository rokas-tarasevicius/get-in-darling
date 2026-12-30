import { beforeAll, describe, expect, it } from 'vitest';
import { NO_INPUT, type SimMap } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { createPeople, type Crowd } from '../../src/sim/people';
import type { Car } from '../../src/sim/traffic/car';
import { Do, type Person } from '../../src/sim/people/person';
import { areasOf } from '../../src/sim/traffic/demand';
import { inBox } from '../../src/sim/traffic/geom';
import { Net } from '../../src/sim/traffic/net';
import { GREEN, Signals } from '../../src/sim/traffic/signals';
import { createTraffic } from '../../src/sim/traffic';
import type { Kerb } from '../../src/sim/traffic/kerb';
import { createSimWorld } from '../../src/sim/world';
import { drive, trips } from './pace';
import type { Inside } from './rig';
import { runSoak } from './soak';

/** The real London, not the test town. The long soaks are in `dev/soak.mjs`; this is what must never break. */
describe('all of Zone 1', () => {
  let map: SimMap;
  beforeAll(async () => { map = await loadSimMap(fileSource()); }, 900_000);

  it('gives everyone a green light in the end, on wheels and on foot', () => {
    const net = new Net(map), signals = new Signals(map, net), LONGEST = 95, STEP = 1;
    const wait = new Map<string, { go: () => boolean; since: number; worst: number }>(), add = (what: string, go: () => boolean): void => { wait.set(what, { go, since: 0, worst: 0 }); };
    for (const k of map.graph.links) if (k.signal >= 0) add(`turn ${k.id} at lights ${k.signal}`, () => signals.link(k) === GREEN);
    for (const c of net.crossings) if (c.signal >= 0) { net.complete(c); add(`people at crossing ${c.id}`, () => signals.walk(c) === 'walk'); for (const q of c.cuts) add(`drivers at crossing ${c.id} on ${q.seg.link ? 'link' : 'lane'} ${q.seg.id}`, () => signals.atCrossing(c, q.seg) === GREEN); }
    for (let t = 0; t < 2 * LONGEST; t += STEP) { signals.tick(t); for (const w of wait.values()) { w.since = w.go() ? 0 : w.since + STEP; if (w.since > w.worst) w.worst = w.since; } }
    expect(wait.size).toBeGreaterThan(5000); expect([...wait].filter(([, w]) => w.worst > LONGEST).map(([k, w]) => `${k}: ${w.worst} s`)).toEqual([]);
  }, 900_000);

  it('brings any light round for the cab within seconds, and no light nearby ever misses its amber', () => {
    const net = new Net(map), signals = new Signals(map, net), used = new Map<number, Set<number>>(), turns = new Map<number, Map<string, readonly number[]>>(), order: Record<string, string> = { red: 'red-amber', 'red-amber': 'green', green: 'amber', amber: 'red' }, least: Record<string, number> = { 'red-amber': 1.9, green: 4.5, amber: 2.9, red: 0 }; let worst = 0, asks = 0; const wrong = new Set<string>();
    for (const k of map.graph.links) if (k.signal >= 0 && k.turn !== 'uturn') { const u = used.get(k.signal) ?? new Set(), t = turns.get(k.signal) ?? new Map(); for (const p of k.phases) u.add(p); t.set(k.phases.join(), k.phases); used.set(k.signal, u); turns.set(k.signal, t); }
    const all = [...used.keys()];
    for (let i = 0; i < all.length; i += 3) {
      const id = all[i], me = map.graph.signals[id], near = all.filter((q) => Math.hypot(map.graph.signals[q].x - me.x, map.graph.signals[q].z - me.z) < 60);
      for (const phases of turns.get(id)!.values()) for (let at = (i * 7) % 23; at < 70; at += 23) {
        for (const q of near) signals.settle(q); let t = 1000 + at, done = false; signals.tick(t); const seen = new Map<string, { colour: string; since: number }>(); asks++;
        while (!done && t < 1080 + at) { done = signals.hurry(id, phases); for (const q of near) for (const p of used.get(q)!) { const key = `${q}/${p}`, colour = signals.phase(q, p), was = seen.get(key); if (was?.colour === colour) continue; if (was) { if (order[was.colour] !== colour) wrong.add(`${key}: ${was.colour} to ${colour}`); else if (was.since > 0 && t - was.since < least[was.colour] && map.graph.signals[q].phases[p].green > 5.5) wrong.add(`${key}: ${was.colour} for ${(t - was.since).toFixed(1)} s`); } seen.set(key, { colour, since: was ? t : 0 }); } signals.tick((t += 1 / 20)); }
        worst = Math.max(worst, t - 1000 - at);
      }
    }
    expect(asks).toBeGreaterThan(1500); expect([...wrong].slice(0, 6)).toEqual([]); expect(worst).toBeLessThan(20);
  }, 900_000);

  it('knows one part of town from another', () => {
    const area = areasOf(map), of = (id: string): string => area(map.graph.edges[map.place(id).stop.edge]);
    expect({ soho: of('soho'), 'covent-garden': of('covent-garden'), selfridges: of('selfridges'), 'grosvenor-square': of('grosvenor-square'), bank: of('bank'), 'lincolns-inn': of('lincolns-inn'), 'brick-lane': of('brick-lane'), whitehall: of('whitehall'), 'the-cut': of('the-cut'), 'kings-cross': of('kings-cross'), 'warwick-way': of('warwick-way') })
      .toEqual({ soho: 'soho', 'covent-garden': 'theatreland', selfridges: 'shops', 'grosvenor-square': 'mayfair', bank: 'city', 'lincolns-inn': 'legal', 'brick-lane': 'east', whitehall: 'westminster', 'the-cut': 'south-bank', 'kings-cross': 'terminus', 'warwick-way': 'homes' });
  });

  it('turns round in the road at the end of a dead end, the way you were taught', () => {
    let t!: Inside; const w = createSimWorld({ map, seed: 1, cab: map.place('lamb').stop, density: { traffic: 0, people: 0 }, traffic: (h) => (t = createTraffic(h) as Inside) }), { net } = t, all = map.graph.edges.flatMap((e) => (e.oneway || e.length < 40 || e.length > 90 || e.width < 7 || e.width > 10 ? [] : [e.id * 2, e.id * 2 + 1].filter((d) => net.allows(d, false) && net.deadEnd(d, false) && net.lanesOf(d).length)));
    const said: string[] = []; let turned = 0, tried = 0; const every = Math.floor(all.length / 14);
    for (let k = 0; k < 14 && tried < 8; k++) {
      const d = all[k * every], seg = net.lane(net.lanesOf(d)[0].id), p = seg.path.at(seg.len / 2, { x: 0, y: 0, z: 0, h: 0, i: 0 }); w.placeCab(p.x + 70, p.z + 70, 0); t.cars.length = 0; for (let i = 0; i < 60; i++) net.solid.warm(p.x, p.z, 200);
      const c = t.fleet.make('car'); c.place(seg, seg.len - 16, 0, 3); t.cars.push(c); const h = c.heading; let i = 0, wall = 0; for (; i < 70 * 60 && t.cars.includes(c); i++) { w.step(NO_INPUT); if (c.about && i % 12 === 0 && t.driver.shunt.inWall(c.x, c.y, c.z, c.heading, c.hl - 0.12, c.hw - 0.12)) wall++; if (!c.about && Math.cos(c.heading - h) < -0.7 && c.speed > 2) { turned++; break; } }
      if (i < 300) continue; tried++; // too far from where the cab was put
      said.push(`${map.graph.names[net.edgeOf(d).name] ?? d}: ${(i / 60).toFixed(0)} s, walls ${wall}`); if (wall > 3) said.push('IN A WALL');
    }
    expect(tried).toBeGreaterThan(5); expect(said.filter((q) => q === 'IN A WALL').length, said.join('; ')).toBeLessThan(2); expect(turned, said.join('; ')).toBeGreaterThan(tried - 3);
  }, 900_000);

  // Little Sanctuary, five cars deep, and the player behind them: one of them gave up half round, set off backwards along the way it had come, and stood across the road for ten minutes.
  it('drives on from a turn in the road it had to give up, instead of backing out through the parked cars', () => {
    let t!: Inside; const w = createSimWorld({ map, seed: 1, cab: { x: 4.7, z: 370.9, heading: -2.53 }, density: { traffic: 0, people: 0 }, traffic: (h) => (t = createTraffic(h) as Inside) }), { net } = t;
    const l = net.lane(map.graph.edges.find((q) => map.graph.names[q.name] === 'Little Sanctuary' && q.length > 60)!.lanes.find((i) => map.graph.lanes[i].dir === 1)!), into = map.graph.links.find((k) => k.to === l.id && k.car)!; for (let i = 0; i < 60; i++) net.solid.warm(4, 390, 200);
    const c = t.fleet.make('car'); c.place(l, 50, 2.2, 0); c.heading = 2.44; c.settle(); c.trail = [net.lane(into.from), net.link(into.id)]; t.cars.push(c); expect(t.driver.retreat(c)).toBe(false); t.driver.halfRound(c, Math.PI);
    const { x, z } = c; let i = 0, west = 0; for (; i < 60 * 60 && t.cars.includes(c) && Math.hypot(c.x - x, c.z - z) < 25; i++) { w.step(NO_INPUT); west = Math.min(west, c.x); } expect(i / 60).toBeLessThan(40); expect(west).toBeGreaterThan(-3);
  }, 900_000);

  // Old Compton Street at closing time: where the strip of a pavement ran into the corner of a house, people walked on the spot against it for up to 37 seconds, one after another.
  it('has nobody walking on the spot against the corner of a house', () => {
    let crowd!: Crowd; const w = createSimWorld({ map, seed: 5, cab: { x: -300, z: -970, heading: 0.98 }, clock: { month: 6, day: 4, weekday: 5, minutes: 1372 }, density: { traffic: 1, people: 1 }, traffic: createTraffic, people: (h) => (crowd = createPeople(h) as Crowd) }), input = { ...NO_INPUT, brake: 1, handbrake: true };
    const at = new Map<number, { x: number; z: number; t: number }>(), caught = new Set<number>(); for (let i = 0; i < 90 * 60; i++) {
      w.step(input); if (i % 6) continue; for (const p of crowd.people) { const o = at.get(p.id); if (!p.live || (p.anim !== 'walk' && p.anim !== 'run') || Math.hypot(p.x - w.cab.x, p.z - w.cab.z) > 45 || !o || Math.hypot(p.x - o.x, p.z - o.z) > 0.35) at.set(p.id, { x: p.x, z: p.z, t: i }); else if (i - o.t > 240) caught.add(p.id); }
    }
    expect(at.size).toBeGreaterThan(100); expect(caught.size).toBeLessThan(2);
  }, 900_000);

  // Parked up on both sides, five from either end: they used to get past each other one by one, half a minute each, while more arrived behind them.
  it('gets two queues past each other in a street with one way through', () => {
    let t!: Inside; const w = createSimWorld({ map, seed: 1, cab: { x: -1160, z: -640, heading: 0 }, density: { traffic: 0, people: 0 }, traffic: (h) => (t = createTraffic(h) as Inside) }), { net } = t, e = map.graph.edges.find((q) => map.graph.names[q.name] === 'Bruton Street' && q.length > 110)!;
    for (let i = 0; i < 60; i++) net.solid.warm(-1130, -715, 200); const [up, down] = [1, -1].map((dir) => net.lane(e.lanes.find((i) => map.graph.lanes[i].dir === dir)!)), queue = (l: typeof up, first: number): Car[] => [0, 1, 2, 3, 4].map((k) => { const c = t.fleet.make(k % 2 ? 'cab' : 'suv'); c.place(l, first - 7 * k, 0.4, 1); t.cars.push(c); return c; });
    const a = queue(up, up.len / 2 + 14), b = queue(down, down.len / 2 - 20), past = (p: Car, q: Car): boolean => !t.cars.includes(p) || !t.cars.includes(q) || (q.x - p.x) * Math.sin(p.heading) - (q.z - p.z) * Math.cos(p.heading) < -3 || p.edge !== e.id || q.edge !== e.id; let i = 0;
    for (; i < 240 * 60 && !a.every((p) => b.every((q) => past(p, q))); i++) w.step(NO_INPUT); expect(i / 60).toBeGreaterThan(5); expect(i / 60).toBeLessThan(70);
  }, 900_000);

  it('puts nobody down in a parked car, a post or a wall, wherever the player jumps to', () => {
    let t!: Inside; const w = createSimWorld({ map, seed: 3, cab: map.place('lamb').stop, clock: { month: 4, day: 14, weekday: 3, minutes: 780 }, density: { traffic: 1, people: 0 }, traffic: (h) => (t = createTraffic(h) as Inside) }), bad: string[] = []; let n = 0;
    for (const id of ['soho-square', 'bank', 'paddington', 'berkeley-square', 'albert-bridge', 'fulham-road', 'st-pauls', 'brick-lane']) {
      const p = map.place(id).stop; w.placeCab(p.x, p.z, p.heading); w.step(NO_INPUT);
      for (const c of t.cars) { n++; for (const s of map.solidsNear(c.x, c.z, c.hl + 1)) if (s.minY < c.y + 1.8 && s.maxY > c.y + 0.25 && inBox(s.ring, c.x, c.z, c.heading, c.hl - 0.05, c.hw - 0.05)) bad.push(`${id}: ${c.kind} in a ${s.kind} at ${c.x.toFixed(0)},${c.z.toFixed(0)}`); }
    }
    expect(n).toBeGreaterThan(400); expect(bad).toEqual([]);
  }, 900_000);

  // Drivers used to look sideways only every two metres along a lane, and went over any post in between.
  it('knows of every post beside a lane, not only those level with where it looks', () => {
    let t!: Inside; createSimWorld({ map, seed: 1, cab: map.place('clerkenwell-green').stop, density: { traffic: 0, people: 0 }, traffic: (h) => (t = createTraffic(h) as Inside) }); const { net } = t, o = { x: 0, y: 0, z: 0, h: 0, i: 0 }, missed: string[] = []; let seen = 0;
    for (const id of ['clerkenwell-green', 'blackfriars-station', 'old-vic', 'science-museum', 'imperial-war-museum', 'st-pancras-hotel', 'bank', 'elephant', 'parliament-square', 'brick-lane', 'paddington', 'royal-opera-house'].filter((q) => map.places.some((r) => r.id === q))) {
      const p = map.place(id); for (let i = 0; i < 200; i++) net.solid.warm(p.x, p.z, 200);
      for (const l of map.graph.lanes) {
        if (Math.hypot(l.pts[0] - p.x, l.pts[2] - p.z) > 200 || l.length < 10) continue; const seg = net.lane(l.id); seg.free(1, 0, 0);
        for (let i = 1; i * 2 < seg.len - 2; i++) for (const along of [-0.75, 0, 0.75]) {
          seg.path.at(i * 2 + along, o); const lift = o.y - map.terrain(o.x, o.z); if (Math.abs(lift) > 0.5) continue;
          for (const q of map.solidsNear(o.x, o.z, 2)) {
            if (q.kind !== 'post' || q.minY > o.y + 0.6 || q.maxY < o.y + 1) continue; const dx = (q.minX + q.maxX) / 2 - o.x, dz = (q.minZ + q.maxZ) / 2 - o.z, on = dx * Math.sin(o.h) - dz * Math.cos(o.h), right = dx * Math.cos(o.h) + dz * Math.sin(o.h);
            if (Math.abs(on) > 0.15 || Math.abs(right) < 0.5 || Math.abs(right) > 1.9) continue; seen++; const free = right > 0 ? seg.freeR[i] : seg.freeL[i]; if (free > Math.abs(right) + 0.3) missed.push(`${id}: lane ${l.id} at ${i * 2} m has ${free.toFixed(1)} m free, post ${q.id} is ${Math.abs(right).toFixed(1)} m off`);
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(10); expect(missed).toEqual([]);
  }, 900_000);

  // A narrow pavement with a pub letting out: two groups met and nobody could get past for a minute. Now they turn their shoulders or step off the kerb.
  it('lets people get past each other on a full pavement', () => {
    let crowd!: Crowd; const slow = new Map<Person, { x: number; z: number; n: number }>(), jammed = new Set<string>(), still = { ...NO_INPUT, brake: 1, handbrake: true };
    for (const [at, clock] of [[{ x: -300, z: -970, heading: 0.98 }, { month: 6, day: 4, weekday: 5, minutes: 1372 }], [map.place('palace-theatre').stop, { month: 10, day: 13, weekday: 3, minutes: 1328 }]] as const) {
      const w = createSimWorld({ map, seed: 5, cab: at, clock, traffic: createTraffic, people: (h) => (crowd = createPeople(h) as Crowd) }); slow.clear();
      for (let i = 0; i < 40 * 60; i++) {
        w.step(still); if (i < 180 || i % 60) continue;
        for (const p of crowd.people) { if (p.doing !== Do.Walk || p.lead || Math.hypot(p.x - w.cab.x, p.z - w.cab.z) > 60) { slow.delete(p); continue; } const o = slow.get(p); if (!o || Math.hypot(p.x - o.x, p.z - o.z) > 0.7) slow.set(p, { x: p.x, z: p.z, n: 0 }); else if (++o.n > 14) jammed.add(`${at.x.toFixed(0)}: person ${p.id}`); }
      }
    }
    expect(jammed.size, [...jammed].join(', ')).toBeLessThan(6); // it used to be a dozen
  }, 900_000);

  it('has cabs waiting at the station rank, and the first in the queue takes the first of them', () => {
    let crowd!: Crowd, t!: Inside; const stop = map.place('rank-victoria').stop, w = createSimWorld({ map, seed: 5, cab: stop, clock: { month: 11, day: 12, weekday: 5, minutes: 1090 }, traffic: (h) => (t = createTraffic(h) as Inside), people: (h) => (crowd = createPeople(h) as Crowd) }), still = { ...NO_INPUT, brake: 1, handbrake: true };
    w.step(still); const cabs = t.cars.filter((c) => c.halt?.kind === 'rank'), line = crowd.sites.all.find((s) => s.kind === 'rank' && Math.hypot(s.x - stop.x, s.z - stop.z) < 40)!; expect(cabs.length).toBeGreaterThan(1); expect(line.have).toBeGreaterThan(2);
    const first = line.who[0]!, second = line.who[1]!; let left = false, up = false; for (let i = 0; i < 75 * 60; i++) { w.step(still); if (!first.live) left = true; if (left && line.who[0] === second) up = true; }
    expect(left, 'somebody got in').toBe(true); expect(up, 'the queue moved up').toBe(true); expect(t.cars.some((c) => cabs.includes(c) && c.occupied), 'and off they went').toBe(true);
  }, 900_000);

  it('has the cabs of a rank drive on when the player is stuck behind them', () => {
    let t!: Inside; const w = createSimWorld({ map, seed: 5, cab: map.place('rank-victoria').stop, clock: { month: 11, day: 12, weekday: 5, minutes: 1090 }, density: { traffic: 0.5, people: 0 }, traffic: (h) => (t = createTraffic(h) as Inside) }), still = { ...NO_INPUT, brake: 1 }; w.step(still);
    const rank = (): Inside['cars'] => t.cars.filter((c) => c.halt?.kind === 'rank'), near = (): number => Math.min(99, ...rank().map((c) => Math.hypot(c.x - w.cab.x, c.z - w.cab.z))), last = rank().sort((a, b) => a.halt!.s - b.halt!.s)[0]; expect(last).toBeDefined();
    w.placeCab(last.x - Math.sin(last.heading) * 20, last.z + Math.cos(last.heading) * 20, last.heading); w.step(still); expect(rank().length).toBeGreaterThan(0);
    for (let i = 0; i < 900 && near() > 9; i++) w.step({ ...NO_INPUT, throttle: w.cab.speed < 3 ? 0.4 : 0 }); expect(near()).toBeLessThan(9.1); for (let i = 0; i < 12 * 60; i++) w.step(still); expect(near()).toBeGreaterThan(14);
  }, 900_000);

  // Mayfair, parked full on both sides but for one way through: a cab and a bus met in the middle, each with a queue behind, and stood there for the rest of the hour.
  it('has two queues that meet in a one-way pinch get past each other', () => {
    let t!: Inside; const w = createSimWorld({ map, seed: 1, cab: { x: -1090, z: -745, heading: 0.9 }, density: { traffic: 0, people: 0 }, traffic: (h) => (t = createTraffic(h) as Inside) }), { net, fleet, cars } = t, still = { ...NO_INPUT, brake: 1, handbrake: true }, near = map.graph.nearestEdge(-1147, -702)!;
    const [a, b] = [0, 1].map((dir) => net.lanesOf(near.edge * 2 + dir)[0]).map((l) => net.lane(l.id)), line = (seg: typeof a, s: number, kinds: Parameters<typeof fleet.make>[0][]): Car[] => kinds.map((k) => { const c = fleet.make(k); c.place(seg, s, 0.4, 0); c.route = [seg.id]; c.settle(); s -= c.length + 1.2; cars.push(c); return c; });
    w.step(still); const mid = a.path.project(-1147, -702, a.len / 2, a.len, a.len), ones = line(a, mid - 2, ['cab', 'car', 'suv', 'cab', 'car', 'cab']), others = line(b, b.len - mid - 2, ['bus', 'cab', 'car', 'cab', 'suv', 'car']), away = (c: Car, from: number, seg: typeof a): boolean => !cars.includes(c) || c.plan[0] !== seg || c.s > from + 12, at = [ones[0].s, others[0].s];
    for (let i = 0; i < 150 * 60; i++) w.step(still); expect(away(ones[0], at[0], a), 'the cab').toBe(true); expect(away(others[0], at[1], b), 'the bus').toBe(true); expect([...ones, ...others].filter((c) => cars.includes(c) && c.wait > 60).length).toBe(0);
  }, 900_000);

  it('has real buses: only London numbers, with stops, the N routes at night', () => {
    let kerb!: Kerb; createSimWorld({ map, seed: 1, cab: map.place('trafalgar-square').stop, density: { traffic: 0.1, people: 0 }, traffic: (h) => { const t = createTraffic(h); ({ kerb } = t as unknown as { kerb: Kerb }); return t; } });
    const day = kerb.lines.filter((l) => kerb.running(l, 1050)), night = kerb.lines.filter((l) => kerb.running(l, 180)), refs = (l: typeof day): Set<string> => new Set(l.map((q) => q.ref));
    expect(refs(day).size).toBeGreaterThan(80); expect([...refs(day)].filter((r) => r[0] === 'N' || /^(UK|A\d|0|Tube)/.test(r))).toEqual([]); expect(refs(night).has('N29')).toBe(true); expect(refs(night).has('9')).toBe(false); expect(refs(night).has('24')).toBe(true);
    // None of them ends on a stub with no way out: a bus stood there until the player had gone, and everybody behind it.
    expect(kerb.lines.filter((l) => !map.graph.lanes.some((q) => q.edge === l.way[l.way.length - 1] >> 1 && (q.dir === 1 ? 0 : 1) === (l.way[l.way.length - 1] & 1) && q.links.some((k) => k.cab && k.turn !== 'uturn'))).map((l) => l.ref)).toEqual([]);
    const long = day.filter((l) => l.way.length > 40); expect(long.filter((l) => l.stops.length >= 3).length / long.length).toBeGreaterThan(0.8);
  });

  // Seen by the game's own test driver: a cab with its nose on an island at Smithfield had fifteen people round it after eight minutes, and nobody ever left.
  it('does not collect a crowd round a cab standing in people\'s way', () => {
    const w = createSimWorld({ map, seed: 15, cab: { x: 1796.1, z: -1796.7, heading: 0.61 }, clock: { month: 1, day: 8, minutes: 1240 }, density: { traffic: 0.15, people: 1 }, traffic: createTraffic, people: createPeople }), near: number[] = [], since = new Map<number, number>(); let longest = 0;
    // On a busy corner somebody is always squeezing past. What matters is that they do get past.
    for (let i = 1; i <= 270 * 60; i++) { w.step({ ...NO_INPUT, brake: 1 }); if (i % 60) continue; const here = new Set(w.peds.filter((p) => Math.hypot(p.x - w.cab.x, p.z - w.cab.z) < 5).map((p) => p.id)); for (const id of since.keys()) if (!here.has(id)) since.delete(id); for (const id of here) { if (!since.has(id)) since.set(id, i); longest = Math.max(longest, (i - since.get(id)!) / 60); } if (i > 180 * 60) near.push(here.size); }
    expect(near.reduce((a, b) => a + b, 0) / near.length, near.join(' ')).toBeLessThan(8); expect(longest).toBeLessThan(75);
  }, 900_000);

  // The game is about driving across town, not about looking at red lights: they notice the cab coming, as they do for a bus.
  it('lets a patient driver across an empty town without many reds, and the reds are short', () => {
    const all = trips(map, 4, 'night', 3).map((t) => drive(map, t, 'calm', { density: 0 })), stops = all.flatMap((r) => r.lights), said = stops.map((t) => t.toFixed(0)).join(' ');
    expect(all.every((r) => r.arrived)).toBe(true); expect(stops.length, said).toBeGreaterThan(20); expect(stops.filter((t) => t > 1.5).length / stops.length, said).toBeLessThan(0.45); expect(stops.filter((t) => t > 16).length, said).toBeLessThan(2); /* one crossing in Regent Street holds an empty road for 24 */ expect(Math.max(...stops), said).toBeLessThan(30);
    expect((all.reduce((n, r) => n + r.seconds, 0) / all.reduce((n, r) => n + r.metres, 0)) * 2000, 'seconds for 2 km').toBeLessThan(330);
  }, 900_000);

  it.each(['kings-cross', 'bank'])('keeps the traffic apart at %s', async (at) => {
    const r = await runSoak({ map, at, minutes: 0.4, cab: 'parked', clock: { month: 11, day: 5, minutes: 1050 }, density: 1 });
    expect(r.count.overlap, 'vehicles through each other').toBe(0); expect(r.count['into-cab'], 'into the cab').toBe(0); expect(r.count['in-vehicle'] + r.count['in-cab'], 'people inside vehicles').toBe(0);
    expect(Object.values(r.vehicleMinutes).reduce((a, b) => a + b, 0)).toBeGreaterThan(15); expect(r.flow.all * 2.237, 'mph, stops included').toBeGreaterThan(3);
  }, 900_000);
});
