import { expect, test } from 'vitest';
import { faceAt, type MouthCue } from './acting';

test('quiet, timed and live speech use the same shapes and silence wins', () => {
  const cues: MouthCue[] = [{ start: 0.3, end: 0.5, shape: 'oh' }];
  expect(faceAt({ cues, elapsed: 0.4 }, 7, 1).face.oh).toBeGreaterThan(0.5);
  expect(faceAt({ cues, elapsed: 0.4, level: 0 }, 7, 1).face.oh).toBe(0);
  expect(faceAt({ cues, elapsed: 0.5, level: 1 }, 7, 1).face.oh).toBe(0);
  const face = faceAt({ level: 1 }, 1, 1).face;
  expect(face.oh + face.aa + face.ee).toBeGreaterThan(0.36);
});

test('sleep keeps the eyes shut and ignores voice level', () => {
  const p = { emotion: 'asleep' } as const;
  expect(faceAt({ ...p, level: 1 }, 5, 4)).toEqual(faceAt(p, 5, 4));
  expect(faceAt(p, 5, 4).face.blink).toBe(1);
});

test('the eyes counter small turns of the head when holding the driver’s gaze', () => {
  for (let frame = 0; frame < 60; frame++) {
    const a = faceAt({ gaze: 'driver', level: 0.8 }, frame / 24, 5.2);
    expect(Math.abs(a.yaw + a.eyeX)).toBeLessThan(0.025);
  }
});
