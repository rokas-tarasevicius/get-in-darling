import { describe, expect, it } from 'vitest';
import type { CabState, SimMap } from '../../src/contracts';
import { loadSimMap } from '../../src/map';
import { Feet, WALL } from '../../src/sim/people/feet';
import { fileSource } from '../../src/map/node';
import { footDemand } from '../../src/sim/traffic/demand';
import { Do, Job } from '../../src/sim/people/person';
import { gridMap } from '../fixtures/gridMap';
import { audit, brief, solidAt, stage, town, who, type Report, type Stage } from './audit';
import { mockStreets, type Mock } from './mock';

const map = gridMap(), EAST = Math.PI / 2;
/** The north pavement of Great Tanner Street runs along z -58.3, the carriageway from -56.8 to -43.2. */
const NORTH = -58.3;
const cabAt = (x: number, z: number, heading = EAST, more: Partial<CabState> = {}): { x: number; z: number; heading: number } => ({ x, z, heading, ...more });
const run = (s: Stage, seconds: number): void => { for (let i = 0; i < seconds * 60; i++) s.step(); };

describe('people about their business', () => {
  const clean = (r: Report): void => {
    expect(r.inSolid, who(r.inSolid)).toEqual([]); expect(r.inRoad, who(r.inRoad)).toEqual([]); expect(r.jumps, who(r.jumps)).toEqual([]); expect(r.spins).toBe(0); expect(r.flicker).toBe(0);
    expect(r.popped.length, who(r.popped)).toBeLessThan(3); expect(r.vanished.length, who(r.vanished)).toBeLessThan(3); expect(r.close / (r.ticks / 20)).toBeLessThan(1);
  };
  it.each([['a weekday morning', 9, 510, 'clear'], ['lunch in the rain', 9, 780, 'rain'], ['a Friday evening', 11, 1200, 'cloudy'], ['two in the morning', 12, 90, 'cloudy']] as const)('keep to the pavements, out of the walls and off each other: %s', (name, day, minutes, weather) => {
    const r = audit(town({ map, clock: { month: 6, day, minutes }, weather, cab: { x: -55, z: -50, heading: 0 } }), 22);
    console.log(`${name}: ${brief(r)}`); clean(r); expect(r.people).toBeGreaterThan(minutes < 120 ? 20 : 120); expect(r.fewest).toBeGreaterThan(r.people * 0.75);
  });
  it('pour out of a theatre when the show ends, and go home', () => {
    const out = (minutes: number): { came: number; off: number } => { const at = map.place('theatre'), s = stage({ map, cab: at.stop, clock: { month: 10, day: 7, weekday: 4, minutes } }), came = new Map<number, [number, number]>(); let off = 0; const first = new Set(s.crowd.people.map((p) => p.id)); for (let i = 0; i < 60 * 40; i++) { s.step(); for (const p of s.crowd.people) { if (!first.has(p.id) && p.anim === 'exit' && !came.has(p.id) && Math.hypot(p.x - at.x, p.z - at.z) < 40) came.set(p.id, [p.x, p.z]); const c = came.get(p.id); if (c && c[0] < 1e8 && Math.hypot(p.x - c[0], p.z - c[1]) > 12) { off++; came.set(p.id, [1e9, 1e9]); first.add(p.id); } } } return { came: came.size, off }; };
    const end = out(1322), middle = out(1260); console.log(`the theatre: ${end.came} came out in 40 s and ${end.off} of them are well away; in the middle of the show ${middle.came}`); expect(end.came).toBeGreaterThan(25); expect(end.off).toBeGreaterThan(1.1 * middle.off); expect(end.came).toBeGreaterThan(1.5 * middle.came);
  });
  it('and the same in the real Soho', async () => {
    const r = audit(town({ map: await loadSimMap(fileSource()), clock: { month: 6, day: 4, minutes: 1290 }, cab: { x: -250, z: -972, heading: 1 } }), 20); console.log(`Soho at half past nine: ${brief(r)}`);
    expect(r.inSolid, who(r.inSolid)).toEqual([]); expect(r.jumps, who(r.jumps)).toEqual([]); expect(r.inRoad.length / (r.people * r.ticks / 5), who(r.inRoad)).toBeLessThan(0.0025); /* where a corrected kerb has moved, somebody walks a step beside it for a moment */ expect(r.people).toBeGreaterThan(200); expect(r.crab).toBeLessThan(0.03);
  });
  it('round a building on a slope, not through it, though the middle of its wall is up in the air', async () => {
    const feet = new Feet(await loadSimMap(fileSource())); expect(feet.at(-3440, -1241.1, 0) & WALL).toBe(WALL); expect(feet.at(-3437, -1237, 0)).toBe(0); // Eastbourne Terrace, by the ramp down to Paddington
  });
  it('on the right deck where one street goes over another, and out of the way of the one below', () => {
    const s = stage({ map, cab: cabAt(55, 40, 0), clock: { minutes: 1080 } }); let over = 0, under = 0;
    for (let i = 0; i < 60 * 12; i++) { s.step(); if (i % 20) continue; for (const p of s.crowd.people) if (Math.abs(p.x - 55) < 6 && Math.abs(p.z - 40) < 7) { const up = p.y - map.terrain(p.x, p.z); if (up > 4) over++; else { under++; expect(up).toBeLessThan(0.3); } } } expect(over).toBeGreaterThan(5); expect(under).toBeGreaterThan(5);
  });

  it('fill the streets at once and keep the pavement ahead of a moving cab full', () => {
    const s = stage({ map, cab: cabAt(-230, -53.4), clock: { minutes: 1080 } }); s.step(); const first = s.crowd.people.length; expect(first).toBeGreaterThan(150); expect(first).toBeLessThanOrEqual(300);
    const ahead = (): number => s.crowd.people.filter((p) => p.x > s.cab.x + 5 && p.x < s.cab.x + 75 && Math.abs(p.z + 50) < 14).length; const start = ahead(); let least = Infinity;
    while (s.cab.x < 130) { s.step(15); if (s.host.tick % 30 === 0) least = Math.min(least, ahead()); } expect(start).toBeGreaterThan(8); expect(least).toBeGreaterThan(5);
    s.crowd.reset(); expect(s.crowd.people.length).toBeGreaterThan(first * 0.6); expect(s.crowd.people.every((p) => Math.hypot(p.x - s.cab.x, p.z - s.cab.z) < 175)).toBe(true);
  });

  it('are the same people doing the same things every time for the same seed', () => {
    const trace = (seed: number): string => { const s = stage({ map, seed, cab: cabAt(-100, -53.4) }); for (let i = 0; i < 240; i++) s.step(i < 90 ? 0 : 12); return s.crowd.people.map((p) => `${p.id} ${p.x} ${p.z} ${p.heading} ${p.anim}`).join('\n'); };
    const a = trace(3); expect(trace(3)).toBe(a); expect(trace(4)).not.toBe(a);
  });

  it('put umbrellas up in the rain, walking and standing, and some run', () => {
    const s = stage({ map, cab: cabAt(-55, -50), weather: 'cloudy', clock: { minutes: 1080 } }); run(s, 2); expect(s.crowd.people.some((p) => p.anim === 'umbrella')).toBe(false);
    s.weather.set('rain', 4); for (let i = 0; i < 9 * 60; i++) { s.weather.step(1 / 60, () => {}); s.step(); }
    const up = s.crowd.people.filter((p) => p.anim === 'umbrella'), want = footDemand(s.clock, s.weather.state, 'west-end').umbrellas; expect(up.length / s.crowd.people.length).toBeGreaterThan(want * 0.6); expect(up.some((p) => p.speed === 0)).toBe(true); expect(up.some((p) => p.speed > 0.8)).toBe(true); expect(s.crowd.people.some((p) => p.anim === 'run')).toBe(true);
  });

  it('are fewer in the City on a Sunday than on a Tuesday', () => {
    const city: SimMap = { ...map, graph: { ...map.graph, edges: map.graph.edges.map((e) => ({ ...e, postcode: 'EC3V' })) } }, count = (day: number): number => { const s = stage({ map: city, cab: cabAt(-55, -50), clock: { month: 6, day, minutes: 760 } }); run(s, 3); return s.crowd.people.length; };
    const tuesday = count(8), sunday = count(13); console.log(`City at lunchtime: ${tuesday} people on a Tuesday, ${sunday} on a Sunday`); expect(sunday).toBeLessThan(tuesday * 0.5);
  });

  it('weave about when drunk, and only then, and nobody sits on air', () => {
    const s = stage({ map, cab: cabAt(-55, -50), clock: { month: 6, day: 12, minutes: 60 } }); run(s, 8); const n = s.crowd.people.filter((p) => p.anim === 'drunk').length; expect(n).toBeGreaterThan(3); expect(s.crowd.people.some((p) => p.anim === 'sit')).toBe(false);
    const day = stage({ map, cab: cabAt(-55, -50), clock: { month: 6, day: 9, minutes: 660 } }); run(day, 2); expect(day.crowd.people.filter((p) => p.anim === 'drunk').length).toBeLessThan(4);
  });
});

describe('crossing the road', () => {
  it('wait at the kerb for the green man, bar the few who go when it is clear', () => {
    let m!: Mock; const s = stage({ map, cab: cabAt(-55, -70, 0), clock: { minutes: 1080 }, people: 0.6, traffic: (h) => (m = mockStreets(h)) }); m.clear = false; const at = new Map<number, Do>(); let started = 0, onRed = 0, waited = 0; const out: string[] = [];
    for (let i = 0; i < 60 * 45; i++) {
      s.step();
      for (const p of s.crowd.people) {
        const was = at.get(p.id); at.set(p.id, p.doing); if (!p.over || p.over.info.kind !== 'signal') continue; const man = m.pedSignal(p.over.info.id);
        if (p.doing === Do.Cross && was !== undefined && was !== Do.Cross) { started++; if (man !== 'walk') onRed++; }
        if (p.doing === Do.Kerb && p.speed === 0) { waited++; if (map.surface(p.x, p.z) < 5) out.push(`${p.id}`); expect(p.over.parts.some((q) => q.info.walkers.some((w) => w.ped === p.id && !w.on))).toBe(true); }
      }
    }
    console.log(`signals: ${started} set out, ${onRed} of them without the green man while the road was never clear, ${(waited / 60).toFixed(0)} person-seconds of waiting`); expect(started).toBeGreaterThan(8); expect(onRed).toBe(0); expect(waited).toBeGreaterThan(600); expect(out).toEqual([]);
    m.clear = true; let bold = 0; at.clear(); for (let i = 0; i < 60 * 40 && !bold; i++) { s.step(); for (const p of s.crowd.people) { const was = at.get(p.id); at.set(p.id, p.doing); if (p.over?.info.kind === 'signal' && p.doing === Do.Cross && was === Do.Kerb && m.pedSignal(p.over.info.id) === 'stop') bold++; } } expect(bold).toBeGreaterThan(0);
  });

  it('walk to the white line when only half the road is clear, stand on it, and go on when the rest is', () => {
    let m!: Mock; const s = stage({ map, cab: cabAt(-55, -70, 0), clock: { minutes: 1080 }, traffic: (h) => (m = mockStreets(h)) }); m.clear = false; m.near = true; const on = new Set<number>(), off: number[] = []; let still = 0;
    for (let i = 0; i < 60 * 40; i++) { s.step(); for (const p of s.crowd.people) if (p.paused > 1) { on.add(p.id); if (p.speed < 0.05) still++; const o = p.over!, c = o.info; expect(o.halfway).toBeLessThan(4); expect(c.kind).not.toBe('zebra'); off.push(Math.abs(p.s - s.crowd.road.middle(o))); expect(p.paused < 5.5 && c.walkers.some((w) => w.ped === p.id), 'drivers are not asked to stop at first').toBe(false); } }
    expect(on.size).toBeGreaterThan(3); expect(still).toBeGreaterThan(60 * 20); expect(Math.max(...off)).toBeLessThan(0.7);
    m.clear = true; run(s, 9); for (const p of s.crowd.people) if (on.has(p.id)) expect(p.paused, `#${p.id}`).toBe(0); expect(s.crowd.people.filter((p) => on.has(p.id) && p.doing !== Do.Cross).length).toBeGreaterThan(0);
  });

  it('tell the drivers where they are and always sign off', () => {
    let m!: Mock; const s = stage({ map, cab: cabAt(-55, -10, 0), clock: { minutes: 1080 }, traffic: (h) => (m = mockStreets(h)) }); let seen = 0;
    for (let i = 0; i < 60 * 14; i++) {
      s.step(0, i > 420 ? -7 : 0); if (i % 10) continue; const live = new Map(s.crowd.people.map((p) => [p.id, p]));
      for (const c of m.net.crossings) for (const w of c.walkers) { const p = live.get(w.ped); expect(p, `ped ${w.ped} on crossing ${c.id}`).toBeDefined(); expect(p!.over).not.toBeNull(); expect(w.u >= 0 && w.u <= 1).toBe(true); if (w.on) { seen++; const x = c.ax + (c.bx - c.ax) * w.u, z = c.az + (c.bz - c.az) * w.u; expect(Math.hypot(p!.x - x, p!.z - z)).toBeLessThan(4.5); } }
    }
    expect(seen).toBeGreaterThan(50); const ids = m.net.crossings.map((c) => c.id); expect(new Set(ids).size).toBe(ids.length); for (const c of m.net.crossings) if (c.id >= 100000) expect(c.kind).toBe('informal');
  });
});

describe('never run over', () => {
  /** Drives a plan of velocities and spins through the crowd, and checks everyone after every tick. */
  const charge = (name: string, at: { x: number; z: number; heading: number }, plan: (t: number) => [number, number, number] | null): { near: number; dives: number; hand: number; fists: number; scared: number } => {
    const s = stage({ map, cab: at, clock: { minutes: 1110 } }); run(s, 0.5); s.events.length = 0; let near = Infinity, dives = 0, leap = 0; const fists = new Set<number>(), was = new Map<number, [number, number, Do]>();
    for (let i = 0; ; i++) {
      const v = plan(i / 60); if (!v) break; s.step(...v); near = Math.min(near, s.nearest());
      for (const p of s.crowd.people) { const o = was.get(p.id); if (o) { leap = Math.max(leap, Math.hypot(p.x - o[0], p.z - o[1])); if (p.doing === Do.Dive && o[2] !== Do.Dive) dives++; } was.set(p.id, [p.x, p.z, p.doing]); if (p.anim === 'fist') fists.add(p.id); if (Math.abs(p.x - s.cab.x) < 9 && Math.abs(p.z - s.cab.z) < 9) { const w = solidAt(map, p.x, p.y, p.z); expect(w, `${name}: #${p.id} in ${w?.kind} at ${p.x},${p.z}`).toBeUndefined(); } }
    }
    const scared = s.events.filter((e) => e[0] === 'pedScared').length; console.log(`${name}: closest ${near.toFixed(2)} m from the box, ${dives} dives, ${fists.size} fists, ${scared} scared, ${s.crowd.dodge.shoves} moved by hand, furthest anyone went in one tick ${leap.toFixed(2)} m`);
    expect(near).toBeGreaterThan(0); return { near, dives, hand: s.crowd.dodge.shoves, fists: fists.size, scared };
  };
  it.each([20, 40, 45])('along a busy pavement at %i m/s', (v) => { // with a run-up from outside the map
     const r = charge(`pavement at ${v}`, cabAt(-285, NORTH), (t) => (t * v < 270 ? [v, 0, 0] : t * v < 270 + v * 2 ? [0, 0, 0] : null)); expect(r.dives).toBeGreaterThan(8); expect(r.hand).toBe(0); expect(r.scared).toBeGreaterThan(8); expect(r.fists).toBeGreaterThan(5); });
  it('in reverse', () => { const r = charge('reversing', cabAt(60, NORTH), (t) => (t < 10 ? [-9, 0, 0] : null)); expect(r.dives).toBeGreaterThan(5); expect(r.hand).toBe(0); });
  it('sliding sideways and spinning', () => {
    charge('sideways', cabAt(-140, -56.5, 0.2), (t) => (t < 9 ? [14, 0, 0.5 * Math.sin(t * 3)] : null)); charge('handbrake spin', cabAt(-140, -55.5), (t) => (t < 9 ? [16, 1.2 * Math.sin(t), 5] : null));
  });
  it('whatever else it does, however impossible', () => {
    charge('zigzag', cabAt(-140, NORTH), (t) => (t < 7 ? [25, 9 * Math.sin(t * 7), 9 * Math.cos(t * 7)] : null)); charge('from standing to 45 in one tick', cabAt(-120, NORTH), (t) => (t < 3.5 ? [45, 0, 0] : null));
    let n = 0; charge('jumping about', cabAt(-120, NORTH), (t) => { n = Math.floor(t * 2); return t < 8 ? [((n * 37) % 41) - 20, (((n * 23) % 17) - 8) * (n & 1), ((n * 13) % 13) - 6] : null; });
  });
  it('by a bus that has been shunted on to the pavement', () => {
    let m!: Mock; const s = stage({ map, cab: cabAt(-100, 0), clock: { minutes: 1110 }, traffic: (h) => (m = mockStreets(h)) }); run(s, 1); const bus = m.put('bus', -140, NORTH + 0.4, EAST, 11); let near = Infinity;
    for (let i = 0; i < 60 * 12; i++) { s.step(); const f = [Math.sin(bus.heading), -Math.cos(bus.heading)]; for (const p of s.crowd.people) { const dx = p.x - bus.x, dz = p.z - bus.z; near = Math.min(near, Math.max(Math.abs(dx * f[0] + dz * f[1]) - 5.5, Math.abs(dz * f[0] - dx * f[1]) - 1.25)); } } expect(near).toBeGreaterThan(0);
  });
  it('and nobody minds a cab that is driven properly', () => {
    const s = stage({ map, cab: cabAt(-230, -48.3), clock: { minutes: 1110 } }); run(s, 1); s.events.length = 0; while (s.cab.x < 225) s.step(12, 0, 0); // the outer lane, straight over the crossings
    const pavement = s.events.filter((e) => e[0] === 'pedScared').length; expect(pavement).toBeLessThan(8);
  });
});

describe('cabs and buses', () => {
  const evening = (forHire: boolean): Stage => stage({ map, cab: cabAt(-140, -50, EAST, { forHire }), clock: { month: 12, day: 10, minutes: 1380 }, people: 0.7 });
  it('raise an arm for a cab with its light on, and not without', () => {
    for (const light of [true, false]) {
      const s = evening(light); run(s, 2); const up = new Set<number>(); let furthest = 0;
      for (let i = 0; i < 60 * (light ? 40 : 20); i++) { s.step(s.cab.x > 225 ? 0 : 8); for (const p of s.crowd.people) if (p.hailing) { if (!up.has(p.id)) { up.add(p.id); furthest = Math.max(furthest, Math.hypot(p.x - s.cab.x, p.z - s.cab.z)); expect(p.job).toBe(Job.Hail); } if (p.shown > 0.6) expect(p.anim).toBe('hail'); } }
      const events = s.events.filter((e) => e[0] === 'hail').length; console.log(`light ${light ? 'on' : 'off'}: ${up.size} arms, first at ${furthest.toFixed(0)} m or less`); if (light) { expect(up.size).toBeGreaterThan(0); expect(furthest).toBeLessThan(71); expect(events).toBe(up.size); } else { expect(up.size).toBe(0); expect(events).toBe(0); }
    }
  });

  it('get into what stops for them', () => {
    let m!: Mock; const s = stage({ map, cab: cabAt(-100, -46.6, EAST, { forHire: false }), clock: { month: 12, day: 10, minutes: 1140 }, people: 0.7, traffic: (h) => (m = mockStreets(h)) }); run(s, 1);
    const ready = (job: Job): number => { for (let i = 0; i < 60 * 60; i++) { const p = s.crowd.people.find((q) => q.job === job && q.doing === Do.Stand); if (p) return p.id; s.step(); } return 0; };
    for (const [job, kind] of [[Job.Hail, 'cab']] as const) {
      const id = ready(job), p = s.crowd.get(id)!; expect(p, kind).toBeDefined();
      const c = { vehicle: 1, kind, ped: id, stop: -1, x: p.x + 0.8 * Math.sin(p.th), z: p.z - 0.8 * Math.cos(p.th), open: false, out: 0, done: false }; m.calls.push(c); run(s, 2); expect(c.done).toBe(false); expect(s.crowd.get(id)).toBeDefined();
      c.open = true; for (let i = 0; i < 600 && !c.done; i++) s.step(); expect(c.done).toBe(true); expect(s.crowd.get(id)).toBeUndefined(); m.calls.length = 0;
    }
    const stop = map.busStops![0], waiting = s.crowd.people.filter((p) => p.job === Job.Bus && s.crowd.sites.all[p.site].stop === stop.id).length, n = s.crowd.people.length, bus = { vehicle: 2, kind: 'bus' as const, ped: 0, stop: stop.id, x: stop.x, z: stop.z + 0.4, open: true, out: 4, done: false }; expect(waiting).toBeGreaterThan(1);
    m.calls.push(bus); let t = 0; while (!bus.done && t++ < 40 * 60) s.step(); const left = s.crowd.people.filter((p) => p.job === Job.Bus && s.crowd.sites.all[p.site].stop === stop.id).length; console.log(`bus: ${waiting} waiting, ${waiting - left} got on, 4 got off, in ${(t / 60).toFixed(0)} s`); expect(bus.done).toBe(true); expect(bus.out).toBe(0); expect(left).toBeLessThan(waiting); void n;
  });
});

describe('people the game looks after', () => {
  it('stay where they are put, jump clear all the same, and come back', () => {
    const s = stage({ map, cab: cabAt(-130, NORTH), people: 0.4 }); run(s, 1); const id = s.crowd.spawn({ x: -90, z: NORTH, heading: 2.5, anim: 'hail', hailing: true, character: 'reet' }), p = s.crowd.get(id)!, at = [p.x, p.z, p.heading];
    run(s, 5); expect([p.x, p.z, p.heading]).toEqual(at); expect(p.anim).toBe('hail'); expect(p.hailing).toBe(true);
    s.crowd.set(id, { anim: 'phone', hailing: false, heading: 1 }); run(s, 1); expect(p.anim).toBe('phone'); expect(p.heading).toBeCloseTo(1); s.crowd.set(id, { x: -88, z: NORTH - 0.5 }); expect(p.x).toBe(-88); s.crowd.set(id, { hailing: true, anim: 'hail' });
    let dived = false, fist = false; while (s.cab.x < 20) { s.step(18); dived ||= p.anim === 'dive'; fist ||= p.anim === 'fist'; if (p.anim === 'dive') expect(p.hailing).toBe(false); } run(s, 12); expect(dived && fist).toBe(true); expect(Math.hypot(p.x + 88, p.z - NORTH + 0.5)).toBeLessThan(0.35); expect(p.hailing).toBe(true); expect(p.anim).toBe('hail');
    s.crowd.reset(); expect(s.crowd.get(id)).toBe(p); s.crowd.remove(id); expect(s.crowd.get(id)).toBeUndefined(); expect(s.crowd.peds.some((q) => q.id === id)).toBe(false);
  });

  it('can be anyone at all', () => {
    const s = stage({ map, cab: cabAt(-55, -50), clock: { minutes: 1110 } }); run(s, 4); const pick = [Do.Walk, Do.Cross, Do.Kerb, Do.Stand].map((d) => s.crowd.people.find((p) => p.doing === d)).filter((p) => p !== undefined); expect(pick.length).toBeGreaterThan(2);
    for (const p of pick) { s.crowd.set(p.id, { anim: 'idle' }); const at = [p.x, p.z]; run(s, 2); expect(Math.hypot(p.x - at[0], p.z - at[1])).toBeLessThan(0.31); expect(p.over).toBeNull(); }
    for (const p of pick) s.crowd.remove(p.id); for (const p of s.crowd.people.slice(0, 60)) s.crowd.remove(p.id); run(s, 1); expect(s.crowd.people.every((p) => p.live)).toBe(true); s.crowd.set(-5, { anim: 'idle' }); s.crowd.remove(-5);
  });

  it('are the only ones there when the streets are meant to be empty', () => { const s = stage({ map, people: 0, cab: cabAt(-55, -50) }); const id = s.crowd.spawn({ x: -40, z: NORTH, heading: 0, anim: 'wait' }); run(s, 5); expect(s.crowd.peds.map((p) => p.id)).toEqual([id]); });
});
