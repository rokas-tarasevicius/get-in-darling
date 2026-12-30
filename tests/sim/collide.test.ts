import { describe, expect, it } from 'vitest';
import { NO_INPUT, type SimEvents, type SolidKind } from '../../src/contracts';
import { createSimWorld } from '../../src/sim/world';
import { airfield } from '../fixtures/airfield';
import { gridMap } from '../fixtures/gridMap';
import { MPH, overlapping, testDrive } from '../fixtures/proving';

const wall = (angle: number, thick: number): [SolidKind, number[]] => { const c = Math.cos(angle), s = Math.sin(angle); return ['wall', [[-150, 0], [150, 0], [150, -thick], [-150, -thick]].flatMap(([x, y]) => [x * c - y * s, -1500 + x * s + y * c])]; };
const charge = (solids: [SolidKind, number[]][], mph: number) => { const map = airfield({ solids }), d = testDrive({ map, tuning: { power: 4 } }); d.reach(mph * MPH); return { map, d }; };

describe('collisions', () => {
  it('never goes through a wall at 120 mph, thick or thin, at any angle', () => {
    for (const thick of [0.05, 12]) for (const deg of [0, 5, 15, 30, 50, 75]) {
      const a = (deg * Math.PI) / 180, { map, d } = charge([wall(a, thick)], 120); expect(d.s.z).toBeGreaterThan(-1450); let hit = 0; d.world.on('collision', (e) => { hit = Math.max(hit, e.impulse); });
      d.until(() => hit > 0, { throttle: 1 }); expect(d.s.speed / MPH).toBeGreaterThan(-60); d.run(3, { throttle: 1 }, () => expect(overlapping(map, d.s)).toBeNull());
      expect(hit).toBeGreaterThan(5000); expect(-d.s.x * Math.sin(a) + (d.s.z + 1500) * Math.cos(a), `${deg} degrees, ${thick} m`).toBeGreaterThan(0);
    }
  });
  it('never goes through a corner, a post or a gap it does not fit', () => {
    const post = (x: number): [SolidKind, number[]] => ['bollard', [x - 0.08, -1500, x, -1500.08, x + 0.08, -1500, x, -1499.92]];
    for (const [name, solids] of [['a sharp corner', [['building', [0.1, -1500, 60, -1560, -60, -1560]]]], ['bollards', [-6, -4.5, -3, -1.5, 0, 1.5, 3, 4.5, 6].map(post)], ['a gap', [['building', [-60, -1500, -0.85, -1500, -0.85, -1540, -60, -1540]], ['building', [0.85, -1500, 60, -1500, 60, -1540, 0.85, -1540]]]]] as [string, [SolidKind, number[]][]][]) {
      const { map, d } = charge(solids, 120); d.run(12, { throttle: 1 }, () => expect(overlapping(map, d.s), name).toBeNull()); if (name !== 'a sharp corner') expect(d.s.z, name).toBeGreaterThan(-1501);
    }
  });
  it('slides along a wall instead of sticking to it', () => {
    for (const deg of [72, 80]) { const { d } = charge([wall((deg * Math.PI) / 180, 1)], 30); const before = d.s.speed; let hit = false; d.world.on('collision', () => { hit = true; }); d.until(() => hit, { throttle: 0.5 }); d.run(1.5, { throttle: 0.5 }); expect(Math.hypot(d.s.vx, d.s.vz)).toBeGreaterThan(before * 0.8); }
  });
  it('drives out of an alley it is wedged across', () => {
    const map = airfield({ solids: [['building', [-30, 40, -1.4, 40, -1.4, -40, -30, -40]], ['building', [1.4, 40, 30, 40, 30, -40, 1.4, -40]]] }), d = testDrive({ map, cab: { x: 0, z: 0, heading: 0.17 } });
    d.run(1, { throttle: 0.6, steer: 1 }); d.run(8, { throttle: 0.7 }, () => expect(overlapping(map, d.s)).toBeNull()); expect(d.s.z).toBeLessThan(-40);
  });
  it('shoves a car out of the way and leaves a bus where it is', () => {
    const push = (kind: 'car' | 'bus'): { moved: number; events: SimEvents['collision'][] } => { const d = testDrive(), events: SimEvents['collision'][] = []; d.world.on('collision', (e) => events.push(e)); d.world.spawnVehicle({ kind, x: 0, z: -40, heading: Math.PI / 2 }); d.reach(9); d.run(4, { throttle: 0.5 }); const v = d.world.vehicles[0]; return { moved: Math.hypot(v.x, v.z + 40), events }; };
    const car = push('car'), bus = push('bus'); expect(car.events[0]).toMatchObject({ with: 'vehicle' }); expect(car.moved).toBeGreaterThan(1); expect(bus.moved).toBeLessThan(car.moved * 0.6);
  });
  it('stays out of the river and inside the map', () => {
    const map = gridMap();
    for (const [x, z, h] of [[200, 214, Math.PI], [225, -100, Math.PI / 2], [-100, 215, 2.6]] as const) { const w = createSimWorld({ map, cab: { x, z, heading: h }, tuning: { power: 3 } }); for (let i = 0; i < 900; i++) { w.step({ ...NO_INPUT, throttle: 1, steer: i > 500 ? 0.4 : 0 }); expect(w.cab.z).toBeLessThan(231); expect(w.cab.x).toBeLessThan(251); expect(overlapping(map, w.cab)).toBeNull(); } }
  });
  it('is never put down inside something', () => { const map = gridMap(); for (let i = 0; i < 400; i++) { const w = i ? shared : shared; w.placeCab(-240 + ((i * 37) % 480), -240 + ((i * 53) % 470), i); expect(overlapping(map, w.cab), `${i}`).toBeNull(); w.step(NO_INPUT); expect(Number.isFinite(w.cab.y)).toBe(true); } });
  it('drives through a street the map has a building standing across, and still not through its front', () => {
    const block: [SolidKind, number[]] = ['building', [-14, -30, 14, -30, 14, -50, -14, -50]], through = testDrive({ map: airfield({ road: 8, solids: [block] }), cab: { x: -2, z: 0, heading: 0 } }); let bangs = 0; through.world.on('collision', () => bangs++);
    through.run(8, { throttle: 0.6 }); expect(bangs).toBe(0); expect(through.s.z).toBeLessThan(-60);
    const beside = testDrive({ map: airfield({ road: 8, solids: [block] }), cab: { x: -9, z: 0, heading: 0 } }); beside.run(4, { throttle: 0.6 }); expect(beside.s.z).toBeGreaterThan(-30);
  });
  it('is put down where it can pull away, not nose to a wall or inside something', () => {
    const map = airfield({ road: 8, solids: [['building', [-14, 6, 0.5, 6, 0.5, -6, -14, -6]], ['wall', [-5, -9, 5, -9, 5, -9.3, -5, -9.3]]] }), d = testDrive({ map, cab: { x: -2, z: 0, heading: 0 } });
    expect(overlapping(map, d.s)).toBeNull(); const { x, z } = d.s; expect(Math.hypot(x + 2, z)).toBeLessThan(30); d.run(3, { throttle: 0.5 }); expect(Math.hypot(d.s.x - x, d.s.z - z)).toBeGreaterThan(8);
  });
  it('puts the cab back on the road when there really is no way out', () => {
    let shut = false, saved = 0; const map = airfield({ road: 8, when: () => shut, solids: [['building', [6, 4, 7, 4, 7, -4, 6, -4]], ['building', [9.2, 4, 10, 4, 10, -4, 9.2, -4]], ['building', [6, -4, 10, -4, 10, -5, 6, -5]], ['building', [6, 5, 10, 5, 10, 4, 6, 4]]] }), d = testDrive({ map, cab: { x: 8.1, z: 0, heading: 0 } }); d.world.on('rescued', () => saved++);
    expect(Math.abs(d.s.x - 8.1)).toBeLessThan(0.5); shut = true; d.run(14, (t) => ({ throttle: 1, reverse: t % 2 > 1 })); expect(saved).toBe(1); expect(Math.abs(d.s.x)).toBeLessThan(4);
  });
});
const shared = createSimWorld({ map: gridMap() });
