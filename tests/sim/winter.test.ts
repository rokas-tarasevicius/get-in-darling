import { it, expect } from 'vitest';
import { cabKit, Surface } from '../../src/contracts';
import { gripAt, roadGrip } from '../../src/sim/vehicle/grip';
import { airfield } from '../fixtures/airfield';
import { MPH, testDrive } from '../fixtures/proving';

it('freezes wet roads in place and keeps settled snow predictable at midnight', () => {
  const w = testDrive({ weather: 'rain' }).world.weather;
  const sample = (x: number) => gripAt(Surface.Road, w, x, 0, { mu: 0, drag: 0, rough: 0, water: 0 }).mu;
  w.temperature = 5; w.leaves = 0; const wet = sample(0);
  w.leaves = 1; const patches = Array.from({ length: 120 }, (_, x) => sample(x));
  expect(Math.min(...patches)).toBeLessThan(wet - 0.15); expect(Math.max(...patches)).toBe(wet);
  w.leaves = 0; w.temperature = -3;
  expect(sample(0)).toBeLessThan(0.46); expect(roadGrip(w)).toBeCloseTo(0.34);
  w.snowCover = 1; expect(sample(0)).toBeCloseTo(0.46); expect(roadGrip(w)).toBeCloseTo(0.46);
});

it('cruises under one key, corrects a drift and stops beside the passenger even on New Year’s Eve', () => {
  for (const weather of ['clear', 'rain', 'snow'] as const) {
    const d = testDrive({ map: airfield({ road: 8 }), weather, clock: { month: 12, day: 31, minutes: 1439 }, cab: { x: -2.15, z: 0, heading: -0.04 } });
    cabKit(d.s).passenger = { x: -4.2, z: -65 };
    let top = 0, wide = 0;
    d.run(18, (_, s) => ({ cruise: true, throttle: s.speed < 20 * MPH ? 0.4 : 0.08 }), () => {
      top = Math.max(top, d.s.speed); wide = Math.max(wide, Math.abs(d.s.x + 2));
    });
    expect(top).toBeGreaterThan(8); expect(wide).toBeLessThan(0.8);
    expect(Math.abs(d.s.speed), weather).toBeLessThan(0.05); expect(Math.abs(d.s.z + 65), weather).toBeLessThan(1.6);
  }
});
