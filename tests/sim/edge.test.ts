import { describe, expect, it } from 'vitest';
import type { CabInput, SimMap } from '../../src/contracts';
import { airfield } from '../fixtures/airfield';
import { MPH, testDrive, turnCounter } from '../fixtures/proving';

/** A street that runs on north over the edge of the map at z = -200. */
const cut = (north = -200): SimMap => ({ ...airfield({ road: 12 }), playable: [{ x: -300, z: north }, { x: 300, z: north }, { x: 300, z: 900 }, { x: -300, z: 900 }] });
const towards = (z = 0, input: Partial<CabInput> = { throttle: 1 }, map = cut()) => {
  const d = testDrive({ map, cab: { x: -3, z, heading: 0 } }), r = { told: 0, bangs: 0, rescued: 0, g: 0, top: 0 }; d.world.on('mapEdge', () => r.told++); d.world.on('collision', () => r.bangs++); d.world.on('rescued', () => r.rescued++);
  d.run(40, input, () => { r.g = Math.min(r.g, d.s.gLong); r.top = Math.max(r.top, d.s.speed); }); return { ...r, d };
};

describe('the edge of the map', () => {
  it('stops the cab gently in a street that runs on over it, says so once, and leaves it there', () => {
    for (const z of [0, 200, -150, -180]) { const r = towards(z); expect(r, `from ${z}`).toMatchObject({ told: 1, bangs: 0, rescued: 0 }); expect(r.g, `from ${z}`).toBeGreaterThan(z > 100 ? -0.85 : -0.65); expect(Math.abs(r.d.s.speed)).toBeLessThan(0.1); expect(r.d.s.z).toBeGreaterThan(-196); expect(r.d.s.z).toBeLessThan(-189); }
    expect(towards(200).top).toBeGreaterThan(40 * MPH);
  });
  it('leaves room to turn round and drive off, and says it again the next time', () => {
    const { d } = towards(), t = turnCounter(d.s); let told = 0, turned = 0; d.world.on('mapEdge', () => told++); d.world.on('savoyTurn', () => turned++);
    d.run(5, { savoy: true }); expect(turned).toBe(1); expect(Math.abs(t())).toBeGreaterThan(2.9); d.run(6, { throttle: 0.6 }); expect(d.s.z).toBeGreaterThan(-175); expect(told).toBeLessThan(2); told = 0;
    d.run(5, (_t, s) => (s.speed > 0.3 ? { brake: 1 } : {})); d.run(4, { savoy: true }); d.run(20, { throttle: 1 }); expect(told).toBe(1);
  });
  it('lets the cab reverse away from it', () => { const { d } = towards(), z = d.s.z; d.run(4, { throttle: 0.6, reverse: true }); expect(d.s.z).toBeGreaterThan(z + 4); });
  it('is a wall that says what it is where no street crosses it', () => {
    const d = testDrive({ map: cut(), cab: { x: 0, z: -150, heading: 0 } }); let told = 0; d.world.on('mapEdge', () => told++); d.run(2.2, { throttle: 0.5, steer: 1 }); d.run(14, (_t, s) => ({ throttle: s.speed < 5 ? 0.5 : 0, steer: s.heading > 0.5 ? -0.3 : 0 })); expect(d.s.x).toBeGreaterThan(14); expect(told).toBe(1); expect(d.s.z).toBeGreaterThan(-200); expect(d.s.z).toBeLessThan(-190);
  });
  it('does not slow anybody down who drives along beside it', () => { const map = cut(); map.playable = [{ x: -9, z: -900 }, { x: 300, z: -900 }, { x: 300, z: 900 }, { x: -9, z: 900 }]; const r = towards(400, { throttle: 1 }, map); expect(r.top).toBeGreaterThan(50 * MPH); });
});
