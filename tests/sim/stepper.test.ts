import { expect, it } from 'vitest';
import { NO_INPUT, type SimWorld } from '../../src/contracts';
import { createStepper } from '../../src/sim/stepper';

it('follows a cab that is moved while the world stands still, and does not go on asking for ground that is not here', () => {
  const cab = { x: 0, y: 0, z: 0, pitch: 0, roll: 0, vx: 0, vy: 0, vz: 0, speed: 0, yawRate: 0, steerAngle: 0, slip: 0, gLong: 0, gLat: 0, heading: 0, susp: [0, 0, 0, 0], wheelSpin: [0, 0, 0, 0] }; let gone = false, ticks = 0;
  const s = createStepper({ cab, step: () => { if (gone) throw new Error('no ground'); ticks++; } } as unknown as SimWorld), read = () => NO_INPUT;
  expect(s.advance(1 / 60, read)).toBe(1); gone = true; expect(() => s.advance(1 / 60, read)).toThrow('no ground');
  cab.x = 900; for (let i = 0; i < 5; i++) expect(s.advance(0, read)).toBe(0); expect(s.cab.x).toBe(900); // the camera goes where the cab is put, and nobody asks again
  gone = false; expect(s.advance(1 / 60, read)).toBe(1); expect(ticks).toBe(2);
});
