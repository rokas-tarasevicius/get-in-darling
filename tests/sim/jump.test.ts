import { expect, it } from 'vitest';
import { cabKit, NO_INPUT, Surface } from '../../src/contracts';
import { airfield } from '../fixtures/airfield';
import { testDrive } from '../fixtures/proving';

it('releases once, pitches up, hangs clear of the road and lands back on its springs', () => {
  for (const speed of [0, 9, 18]) {
    const d = testDrive({ map: airfield({ road: 8, humps: [{ kind: 'hump', t: 5012 }] }) });
    d.reach(speed);
    const kit = cabKit(d.s), actions: boolean[] = [], hops: number[] = [];
    d.world.on('cabAction', e => actions.push(e.active));
    d.world.on('airborne', e => hops.push(e.seconds));
    kit.fittings = { jump: true };
    let top = 0, nose = 0, compression = 0;
    d.run(3, { jump: true }, t => {
      top = Math.max(top, d.s.y); nose = Math.max(nose, d.s.pitch);
      if (t > 0.6) compression = Math.max(compression, ...d.s.susp);
    });
    expect(actions).toEqual([true, false]); expect(hops).toHaveLength(1);
    expect(hops[0]).toBeGreaterThan(0.72); expect(hops[0]).toBeLessThan(1.04);
    expect(top).toBeGreaterThan(1); expect(top).toBeLessThan(1.24);
    expect(nose).toBeGreaterThan(0.06); expect(compression).toBeGreaterThan(0.065);
    expect(d.s.airborne).toBe(false); expect(Math.abs(d.s.pitch)).toBeLessThan(0.03);
    expect(Math.abs(d.s.y)).toBeLessThan(0.03); expect(Math.abs(d.s.roll)).toBeLessThan(0.02);
  }
});
it('keeps the latch shut with no fitting, an unsafe landing, or a person or vehicle in the way', () => {
  for (const why of ['stock', 'wall', 'water', 'kerb', 'bus', 'person', 'fence']) {
    const map = airfield({ size: why === 'fence' ? 19 : 500, solids: why === 'wall' ? [['building', [-4,-16, 4,-16, 4,-15, -4,-15]]] : [] });
    const ground = map.ground;
    map.ground = (x,z,y,out) => { const g = ground(x,z,y,out); if (z < -14 && (why === 'water' || why === 'kerb')) g.surface = why === 'water' ? Surface.Water : Surface.Pavement; return g; };
    const d = testDrive({ map, ...(why === 'fence' ? { cab: { x: 14, z: 0, heading: 0 } } : {}) }); d.reach(9); // beside the street: in it the cab would brake for the edge
    const kit = cabKit(d.s); kit.fittings = { jump: why !== 'stock' };
    if (why === 'bus') d.world.spawnVehicle({ kind: 'bus', x: 0, z: -20, heading: 0 });
    if (why === 'person') { d.world.spawnPed({ x: 0, z: -16, heading: 0, anim: 'wait' }); kit.people = d.world.peds; }
    d.world.step({ ...NO_INPUT, jump: true });
    expect(kit.jumping, why).toBe(false);
  }
});


it('recognises the arch button, respects a story lock and releases again after landing uphill', () => {
  const d = testDrive({ tuning: { boost: 1.5 }, map: airfield({ height: (_, z) => -z * 0.07 }) });
  d.reach(9);
  const kit = cabKit(d.s);
  kit.fittings = { jump: false }; d.run(0.1, { jump: true });
  expect(kit.jumping).toBe(false);
  kit.fittings = {}; d.run(0.1);
  for (let i = 0; i < 2; i++) {
    d.run(0.3, { jump: true }); expect(kit.jumping).toBe(true);
    d.run(1.8); expect(kit.jumping).toBe(false);
    expect(Math.abs(d.s.y + 0.07 * d.s.z)).toBeLessThan(0.05);
  }
});

it('clears the opening joint of Tower Bridge by a metre and keeps driving', async () => {
  const { loadSimMap } = await import('../../src/map');
  const { fileSource } = await import('../../src/map/node');
  const map = await loadSimMap(fileSource());
  const d = testDrive({ map, clock: { month: 8, day: 30, minutes: 900, rate: 0 } });
  const { world, s } = d, lift = world.streets!.lift!, p = lift.site;
  const sh = Math.sin(p.heading), ch = Math.cos(p.heading), chain = () => (s.x - p.x) * sh - (s.z - p.z) * ch;
  world.placeCab(p.x + 120 * sh + 2 * ch, p.z - 120 * ch + 2 * sh, p.heading + Math.PI);
  cabKit(s).fittings = { jump: true };
  let peak = 0, landing = Infinity;
  const hits: string[] = [];
  world.on('collision', e => hits.push(e.with)); world.on('rescued', () => hits.push('rescue'));
  world.on('cabAction', e => { if (e.action === 'jump' && !e.active) landing = chain(); });
  for (let i = 0; i < 1600 && chain() > -110; i++) {
    world.step({ ...NO_INPUT, jump: chain() < 6 && chain() > 4, throttle: s.speed < 11 ? 1 : 0.18 });
    if (!cabKit(s).jumping) continue;
    const low = s.susp.map((travel, j) => {
      const a = j < 2 ? 1.49 : -1.5, b = j % 2 ? 0.803 : -0.803, f = Math.sin(s.heading), r = Math.cos(s.heading);
      const deck = world.map.ground(s.x + f * a + r * b, s.z - r * a + f * b, s.y).y;
      return s.y + s.pitch * a - s.roll * b + travel - deck;
    });
    peak = Math.max(peak, Math.min(...low));
  }
  expect(peak).toBeGreaterThan(0.8); expect(peak).toBeLessThan(1.2);
  expect(landing).toBeLessThan(-2); expect(landing).toBeGreaterThan(-20);
  expect(chain()).toBeLessThan(-105); expect(s.airborne).toBe(false); expect(hits).toEqual([]);
});
