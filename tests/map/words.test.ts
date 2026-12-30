import { expect, it } from 'vitest';
import { clash } from '../../src/view/city/build/ground';

it('writes one LOOK where two crossings meet at a corner', () => {
  const a = { x: 0, y: 5, z: 0, h: 0 }, at = (x: number, z: number, h: number, y = 5) => clash(a, { x, y, z, h });
  expect(at(0.5, 0.4, Math.PI / 2)).toBe(true); // across each other
  expect(at(1.5, 0.1, 0)).toBe(true); // end to end
  expect(at(0, 1.6, Math.PI)).toBe(false); // the two sides of a narrow street
  expect(at(1.6, 1.3, Math.PI / 2)).toBe(false); // round the corner
  expect(at(0, 0, 0, 11)).toBe(false); // on the bridge above
});
