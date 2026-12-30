import { BufferGeometry, Float32BufferAttribute } from 'three';
import { expect, test } from 'vitest';
import { cast } from './cast';
import { sculpt } from './sculpt';

test('age changes the cheek profile while leaving the template and eye atlas untouched', () => {
  const source = new BufferGeometry();
  source.setAttribute('position', new Float32BufferAttribute([0, 1, 0, 1, 1, 0, 0, 0, 0], 3));
  source.setAttribute('uv', new Float32BufferAttribute([0.61, 0.36, 0.61, 0.43, 0.27, 0.94], 2));
  const older = sculpt(source, cast.adler).getAttribute('position');
  const younger = sculpt(source, { ...cast.adler, age: 25 }).getAttribute('position');
  expect(older.getY(0)).toBeLessThan(younger.getY(0));
  expect(older.getX(1)).toBeGreaterThan(younger.getX(1));
  expect(older.getZ(2)).toBe(0);
  expect(source.getAttribute('position').getY(0)).toBe(1);
});

test('the ears of a family stand off the head, and nothing else of the face moves', () => {
  const source = new BufferGeometry();
  // The cheek end of an ear, its rim, its top, and the tip of the nose.
  source.setAttribute('position', new Float32BufferAttribute([0.08, 1.67, 0.02, 0.1, 1.67, -0.01, 0.097, 1.69, -0.005, 0, 1.66, 0.14], 3));
  source.setAttribute('uv', new Float32BufferAttribute([0.74, 0.346, 0.77, 0.346, 0.765, 0.32, 0.5, 0.347], 2));
  const his = sculpt(source, cast.fergal).getAttribute('position'),
    plain = sculpt(source, { ...cast.fergal, ears: undefined }).getAttribute('position');
  expect(his.getX(1) - plain.getX(1)).toBeGreaterThan(0.015);
  expect(his.getX(0)).toBeCloseTo(plain.getX(0), 3);
  expect(his.getY(2)).toBeGreaterThan(plain.getY(2) + 0.003);
  expect(his.getX(3)).toBe(plain.getX(3));
  expect(cast['fergal-sister'].ears).toBeGreaterThan(0.5);
});
