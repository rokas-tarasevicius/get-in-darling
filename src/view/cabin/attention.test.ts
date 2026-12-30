import { test, expect } from 'vitest';
import { lookAngle, listenerTarget } from './attention';

test('the two sides of the bench turn towards one another, or back to the mirror', () => {
  const left = lookAngle(-0.3, 1.62, Math.PI, 0.3, 1.62);
  const right = lookAngle(0.3, 1.62, Math.PI, -0.3, 1.62);
  expect(left).toBeLessThan(-1);
  expect(right).toBeCloseTo(-left);
  expect(lookAngle(0, 1.62, Math.PI, 0, 0.31)).toBeCloseTo(0);
  expect(Math.abs(lookAngle(0.3, 1.62, Math.PI, 0, 0.31))).toBeLessThan(0.3);
});

test('turn taking respects explicit directions and sleeping passengers', () => {
  expect(listenerTarget(0, 3, 2, {}, 0)).toBe(2);
  expect(listenerTarget(2, 3, 2, { gaze: 'driver' }, 0)).toBe(-1);
  expect(listenerTarget(0, 2, 1, { emotion: 'asleep' }, 0)).toBe(-1);
  expect(listenerTarget(0, 2, 1, { gaze: 'window' }, 0)).toBe(-1);
  expect(listenerTarget(1, 2, -1, {}, 2)).toBe(0);
  expect(listenerTarget(0, 2, -1, {}, 2)).toBe(1);
});

test('a new couple keep looking at one another while old hands can look away', () => {
  expect(listenerTarget(0, 2, -1, {}, 0, 'close')).toBe(1);
  expect(listenerTarget(0, 2, 1, {}, 0, 'familiar')).toBe(-1);
  expect(listenerTarget(0, 2, 1, { emotion: 'asleep' }, 0, 'close')).toBe(-1);
});
