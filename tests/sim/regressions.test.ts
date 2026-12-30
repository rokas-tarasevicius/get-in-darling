import { describe, expect, it } from 'vitest';
import { NO_INPUT, wrapAngle, type SimEvents, type SolidKind, type WeatherPreset } from '../../src/contracts';
import { createSimWorld } from '../../src/sim/world';
import { airfield } from '../fixtures/airfield';
import { gridMap } from '../fixtures/gridMap';
import { DEG, MPH, testDrive, turnCounter } from '../fixtures/proving';

/** Faults found by people trying to break the driving. Each one happened. */
describe('things that went wrong once', () => {
  it('steers the way you steer while braking, in any weather', () => { for (const w of ['cloudy', 'rain', 'snow'] as WeatherPreset[]) for (const brake of [0.5, 1]) { const d = testDrive({ weather: w }), t = turnCounter(d.s); d.reach(30 * MPH); d.until(() => d.s.speed < 0.3, { brake, steer: 1 }, 12); expect(t() * DEG, `${w} ${brake}`).toBeGreaterThan(12); expect(d.s.x).toBeGreaterThan(1.5); } });
  it('ends a Savoy turn after half a circle however fast it went in, and nobody calls it hard braking', () => {
    for (const w of ['cloudy', 'snow'] as WeatherPreset[]) for (const v of [0, 5, 9, 14]) { const d = testDrive({ weather: w }), t = turnCounter(d.s), told: string[] = []; d.reach(v); for (const k of ['savoyTurn', 'hardBrake', 'hardCorner'] as (keyof SimEvents)[]) d.world.on(k, () => told.push(k)); let all = 0; d.run(7, { savoy: true }, () => { all = t(); }); expect(Math.abs(all) * DEG, `${w} ${v}`).toBeGreaterThan(174); expect(Math.abs(all) * DEG, `${w} ${v}`).toBeLessThan(184); expect(told.filter((k) => k === 'savoyTurn').length).toBe(1); expect(told.filter((k) => k === 'hardCorner').length).toBe(0); }
  });
  it('finishes a Savoy turn that was let go of half way, facing along the street', () => { for (const part of [50, 90, 130]) { const d = testDrive({ map: airfield({ road: 9 }), cab: { x: -2, z: 0, heading: 0 } }), t = turnCounter(d.s); let all = 0; d.until(() => { all += t() - all; return Math.abs(all) * DEG > part; }, { savoy: true }); d.run(0.25); d.run(5, { savoy: true }); expect(Math.abs(wrapAngle(d.s.heading - Math.PI)) * DEG, `${part}`).toBeLessThan(4); } });
  it('waits behind a bus instead of driving through it', () => { const d = testDrive({ map: airfield({ road: 12 }), cab: { x: 0, z: 0, heading: 0 } }); d.world.spawnVehicle({ kind: 'bus', x: 0, z: -25, heading: 0 }); d.run(20, { throttle: 0.5 }); const bus = d.world.vehicles[0]; expect(d.s.z - bus.z).toBeGreaterThan(10.9 / 2 + 4.88 / 2 - 0.1); });
  it('stays put on a hill with a foot resting on the pedal, and boost works without the pedal', () => { for (const throttle of [0, 0.03, 0.1]) { const d = testDrive({ map: airfield({ height: (_x, z) => -z * 0.1 }) }); d.run(4, { throttle }); expect(d.s.z, `${throttle}`).toBeLessThan(0.05); } const b = testDrive({ tuning: { boost: 2 } }); b.run(2, { boost: true }); expect(b.s.speed).toBeGreaterThan(4); });
  it('sets off with the braking help on', () => { const d = testDrive({ assists: { braking: 1 } }); d.run(3, { throttle: 0.2 }); expect(d.s.speed).toBeGreaterThan(2); });
  it('comes back from numbers that are not numbers', () => { const d = testDrive(); d.reach(10); d.run(0.1, { throttle: NaN, savoy: true, steer: NaN }); d.world.tuning.power = NaN; d.run(0.1, { throttle: 1 }); d.world.tuning.power = 1; d.run(4, { throttle: 1 }); expect(d.s.speed).toBeGreaterThan(8); });
  it('gives whoever gets in a clean slate', () => { const d = testDrive(); for (let i = 0; i < 5; i++) { d.run(3, { throttle: 1 }); d.run(2, { brake: 1, steer: 1 }); } expect(d.s.comfort).toBeLessThan(0.6); d.until(() => d.s.speed < 0.1, { brake: 1 }); d.s.doorsOpen = 1; d.run(1); expect(d.s.comfort).toBeLessThan(0.6); d.s.doorsOpen = 0; d.run(5, (_t, s) => ({ throttle: s.speed < 5 ? 0.25 : 0 })); expect(d.s.comfort).toBeGreaterThan(0.95); });
  it('calls a crash a crash, not a near miss, and reports all of it', () => { const d = testDrive(), told: SimEvents['collision'][] = []; let shaves = 0; d.world.on('nearMiss', () => shaves++); d.world.on('collision', (e) => told.push(e)); d.world.spawnVehicle({ kind: 'car', x: 0, z: -60, heading: 0 }); d.until(() => told.length > 0, (_t, s) => ({ throttle: s.speed < 9 ? 1 : 0.1 })); expect(shaves).toBe(0); expect(told[0].impulse).toBeGreaterThan(5500); });
  it('straightens up when it is reversing and the wheel is let go', () => { const d = testDrive(), t = turnCounter(d.s); d.until(() => d.s.speed < -6, { reverse: true, throttle: 1 }); t(); d.run(0.45, { reverse: true, throttle: 0.5, steer: 1 }); const at = Math.abs(t()); d.run(2, { reverse: true, throttle: 0.3 }); expect(Math.abs(t())).toBeLessThan(at * 2.6); });
});

describe('rough ground', () => {
  it('stays on its wheels after one of them has hung over a hole', () => {
    const d = testDrive({ map: airfield({ height: (x, z) => (x < -2.3 && Math.abs(z + 60) < 1 ? -5 : 0) }), cab: { x: -2, z: 0, heading: 0 } }); d.reach(6); d.run(9, { throttle: 0.3 });
    expect(d.s.z).toBeLessThan(-75); expect(Math.abs(d.s.roll)).toBeLessThan(0.05); expect(Math.abs(d.s.y)).toBeLessThan(0.1); expect(Math.abs(d.s.x + 2)).toBeLessThan(1.5);
  });
  it('is eased off a thin post right in front of it and drives on, without being put anywhere', () => {
    for (const gear of [1, -1]) for (const off of [0, 0.2, -0.2]) {
      const z = -5 * gear, d = testDrive({ map: airfield({ road: 8, solids: [['post', [off - 0.1, z - 0.1, off + 0.1, z - 0.1, off + 0.1, z + 0.1, off - 0.1, z + 0.1]]] }), cab: { x: 0, z: 0, heading: 0 } }); let saved = 0; d.world.on('rescued', () => saved++);
      expect(d.until(() => d.s.z * gear < -9, { throttle: 1, reverse: gear < 0 }, 20), `${gear} ${off}`).toBeLessThan(gear > 0 ? 5 : 8); expect(saved).toBe(0);
    }
  });
  it('goes further off every time a rescue did not help', () => {
    const pen: [SolidKind, number[]][] = [['railing', [-6, 8, 6, 8, 6, 8.4, -6, 8.4]], ['railing', [-6, -8, 6, -8, 6, -8.4, -6, -8.4]], ['railing', [-6, 8, -5.6, 8, -5.6, -8, -6, -8]], ['railing', [5.6, 8, 6, 8, 6, -8, 5.6, -8]]];
    let shut = false; const d = testDrive({ map: airfield({ road: 8, solids: pen, when: () => shut }), cab: { x: -2, z: 0, heading: 0 } }); shut = true; let saved = 0; d.world.on('rescued', () => saved++);
    d.until(() => saved === 1, { throttle: 1 }, 30); expect(Math.abs(d.s.z)).toBeLessThan(8); d.until(() => saved === 2, { throttle: 1 }, 30); expect(Math.abs(d.s.z)).toBeGreaterThan(19); // the first time it was put down in the same pen
  });
  it('starts again with the nearest road when the cab has driven off since the last rescue', () => {
    const pen = (z: number): [SolidKind, number[]][] => [[-6, 8, 6, 8.4], [-6, -8.4, 6, -8], [-6, -8, -5.6, 8], [5.6, -8, 6, 8]].map(([a, b, c, e]) => ['railing', [a, z + b, c, z + b, c, z + e, a, z + e]]); let pens: 0 | 1 | 2 = 0; const at: number[] = [];
    const near = airfield({ road: 8, solids: pen(0), when: () => pens === 1 }), next = airfield({ road: 8, solids: [...pen(-40), ...pen(40)], when: () => pens === 2 }), map = { ...near, solidsNear: (x: number, z: number, r: number) => [...near.solidsNear(x, z, r), ...next.solidsNear(x, z, r).map((o) => ({ ...o, id: o.id + 10 }))] };
    const d = testDrive({ map, cab: { x: -2, z: 0, heading: 0 } }); let was = { x: 0, z: 0 }; d.world.on('rescued', () => at.push(Math.hypot(d.s.x - was.x, d.s.z - was.z))); const stuck = (): void => { const n = at.length; for (let i = 0; i < 60 * 30 && at.length === n; i++) { was = { x: d.s.x, z: d.s.z }; d.world.step({ ...NO_INPUT, throttle: 1 }); } };
    pens = 1; stuck(); pens = 0; d.until(() => Math.abs(d.s.z) > 39, (_t, s) => ({ throttle: s.speed < 4 ? 0.4 : 0 })); d.run(2, { brake: 1 }); pens = 2; stuck(); expect(at).toHaveLength(2); expect(at[0]).toBeLessThan(15); expect(at[1]).toBeLessThan(15);
  });
});

describe('the world around it', () => {
  it('moves the wind smoothly', () => { const w = createSimWorld({ map: airfield(), weather: 'fog' }); w.setWeather('windy', 30); let was = w.weather.wind, most = 0; for (let i = 0; i < 2400; i++) { if (i === 700) w.setWeather('fog', 20); w.step(NO_INPUT); most = Math.max(most, Math.abs(w.weather.wind - was)); was = w.weather.wind; } expect(most).toBeLessThan(0.1); });
  it('never floods a street with drizzle', () => { const w = createSimWorld({ map: airfield(), weather: 'drizzle' }); for (let i = 0; i < 60 * 60 * 6; i++) w.step(NO_INPUT); expect(w.weather.puddles).toBeLessThan(0.2); });
  it('keeps the weekday when only the time is set, and passes density on', () => { let seen = { traffic: 9, people: 9 }; const w = createSimWorld({ map: airfield(), clock: { month: 5, day: 12, weekday: 6 }, people: (h) => { seen = h.density; return { peds: [], step: () => {}, spawn: () => 0, set: () => {}, remove: () => {}, reset: () => {} }; } }); w.setClock({ minutes: 700 }); expect(w.clock.weekday).toBe(6); w.setClock({ minutes: NaN }); expect(w.clock.minutes).toBe(700); w.density = { traffic: 0, people: 0.5 }; expect(seen).toEqual({ traffic: 0, people: 0.5 }); });
  it('notices red lights, wrong turns and new streets once each', () => {
    const map = gridMap(), go = (x: number, z: number, h: number, sec: number, from = 0): string[] => { const w = createSimWorld({ map, cab: { x, z, heading: h } }), out: string[] = []; for (let i = 0; i < from * 60; i++) w.step(NO_INPUT); w.on('redLight', (e) => out.push(`red ${e.signal}`)); w.on('wrongWay', () => out.push('wrong')); w.on('street', (e) => out.push(e.name)); for (let i = 0; i < sec * 60; i++) w.step({ ...NO_INPUT, throttle: w.cab.speed < 9 ? 0.5 : 0 }); return out; };
    expect(go(-85, -51.7, Math.PI / 2, 5, 25).filter((s) => s !== 'Great Tanner Street')).toEqual(['red 0']); expect(go(-85, -51.7, Math.PI / 2, 5, 1).filter((s) => s !== 'Great Tanner Street')).toEqual([]);
    expect(go(145, -60, 0, 9)).toEqual(expect.arrayContaining(['wrong'])); expect(go(145, -60, 0, 9).filter((s) => s === 'wrong').length).toBe(1);
  });
});
