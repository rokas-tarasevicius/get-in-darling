import { describe, expect, it } from 'vitest';
import { NO_INPUT, type CabInput, type SimEvents } from '../../src/contracts';
import { createRng } from '../../src/sim/rng';
import { createSimWorld } from '../../src/sim/world';
import { gridMap } from '../fixtures/gridMap';

const map = gridMap(), go: CabInput = { ...NO_INPUT, throttle: 1 };
const run = (w: ReturnType<typeof createSimWorld>, seconds: number, input: CabInput = NO_INPUT): void => { for (let i = 0; i < seconds * 60; i++) w.step(input); };

describe('world', () => {
  it('ticks at 60 Hz and moves the clock at four times real speed', () => {
    const w = createSimWorld({ map, clock: { month: 12, day: 31, minutes: 1439 } }); run(w, 60);
    expect(w.tick).toBe(3600); expect(w.time).toBeCloseTo(60); expect(w.clock).toMatchObject({ month: 1, day: 1 }); expect(w.clock.minutes).toBeCloseTo(3, 3);
  });
  it('soaks the road when it rains, floods it, then dries out slowly', () => {
    const w = createSimWorld({ map, weather: 'clear' }); expect(w.weather.wet).toBe(0);
    w.setWeather('rain', 20); run(w, 8); expect(w.weather.rain).toBeLessThan(0.15); expect(w.weather.cloud).toBeGreaterThan(0.5);
    run(w, 60); expect(w.weather.wet).toBeGreaterThan(0.8); const early = w.weather.puddles; run(w, 120); expect(w.weather.puddles).toBeGreaterThan(early + 0.2);
    w.setWeather('clear', 20); run(w, 60); expect(w.weather.wet).toBeGreaterThan(0.5); const left = w.weather.puddles; run(w, 400); expect(w.weather.wet).toBe(0); expect(w.weather.puddles).toBeLessThan(left);
  });
  it('lets snow lie in the cold and melt into wet roads', () => {
    const w = createSimWorld({ map, weather: 'cloudy', clock: { month: 12 } }); w.setWeather('snow', 10); run(w, 90); expect(w.weather.snowCover).toBeGreaterThan(0.4); expect(w.weather.temperature).toBeLessThan(2);
    w.setWeather('rain', 10); run(w, 120); expect(w.weather.snowCover).toBe(0); expect(w.weather.wet).toBeGreaterThan(0.8);
  });
  it('jumps straight to settled weather with 0 seconds and never leaves 0 to 1', () => {
    const w = createSimWorld({ map }); w.setWeather('storm', 0); expect(w.weather).toMatchObject({ wet: 1, puddles: 1, rain: 1 });
    const thunder: SimEvents['thunder'][] = []; w.on('thunder', (e) => thunder.push(e));
    const r = createRng(4), kinds = ['clear', 'rain', 'snow', 'storm', 'heat', 'fog', 'windy', 'drizzle', 'cloudy'] as const;
    run(w, 90); expect(thunder.length).toBeGreaterThan(3);
    for (let i = 0; i < 40; i++) { w.setWeather(r.pick(kinds), r.range(0, 12)); const before = { ...w.weather }; w.step(NO_INPUT); for (const k of ['cloud', 'rain', 'snow', 'fog', 'wet', 'puddles', 'snowCover', 'leaves', 'haze', 'lightning'] as const) { expect(w.weather[k]).toBeGreaterThanOrEqual(0); expect(w.weather[k]).toBeLessThanOrEqual(1); } if (before.preset !== 'storm') expect(Math.abs(w.weather.rain - before.rain)).toBeLessThan(0.1); run(w, r.range(1, 9)); }
  });
  it('plugs in traffic and people systems and calls them in order', () => {
    const calls: string[] = [];
    const w = createSimWorld({ map,
      traffic: (h) => ({ vehicles: [], signal: () => 'amber', pedSignal: () => 'walk', spawn: () => 5, remove: () => {}, knock: () => {}, mass: () => 0, reset: () => void calls.push('traffic reset'), step: () => void calls.push(`traffic ${h.tick}`) }),
      people: (h) => ({ peds: [], spawn: () => 9, set: () => {}, remove: () => {}, reset: () => void calls.push('people reset'), step: () => { calls.push(`people ${h.tick}`); h.emit('pedScared', { ped: 3 }); } }) });
    w.on('pedScared', (e) => calls.push(`scared ${e.ped}`)); w.step(NO_INPUT); w.placeCab(0, 220, 0);
    expect(calls).toEqual(['traffic 1', 'people 1', 'scared 3', 'traffic reset', 'people reset']); expect(w.signal(0, 0)).toBe('amber');
  });
  it('runs signals and scripted vehicles without a traffic system', () => {
    const w = createSimWorld({ map }), seen = new Set<string>(); for (let i = 0; i < 45 * 60; i++) { w.step(NO_INPUT); seen.add(w.signal(0, 0)); expect(w.signal(0, 0) === 'green' && w.signal(0, 1) === 'green').toBe(false); }
    expect([...seen].sort()).toEqual(['amber', 'green', 'red', 'red-amber']);
    const r = map.graph.route(map.place('station').stop, map.place('hospital').stop, 'car')!, id = w.spawnVehicle({ kind: 'bus', x: r.pts[0], z: r.pts[2], heading: Math.PI / 2, route: r.pts, pace: 9 }); run(w, r.length / 9 + 3);
    const v = w.vehicles.find((q) => q.id === id)!; expect(Math.hypot(v.x - r.pts[r.pts.length - 3], v.z - r.pts[r.pts.length - 1])).toBeLessThan(2); w.removeVehicle(id); expect(w.vehicles.length).toBe(0);
  });
  it('drives', () => { const w = createSimWorld({ map }), x = w.cab.x; run(w, 4, go); expect(w.cab.speed).toBeGreaterThan(8); expect(w.cab.x - x).toBeGreaterThan(15); });
});
