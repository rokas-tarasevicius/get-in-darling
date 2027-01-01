import { expect, it } from 'vitest';
import sizes from 'virtual:file-sizes';
import { fleet, shapeFile, shapesFor } from './index';

const at = { x: 0, z: 0 }, v = (id: number, kind: 'car' | 'van' | 'bus', x: number, variant = 1) => ({ id, kind, variant, x, z: 0, length: kind === 'bus' ? 11 : 4.5 });
it('fetches for the first picture what is in it, in the shape it is seen in', () => {
  expect(shapesFor([v(1, 'van', 12), v(2, 'car', 30), v(3, 'car', 200), v(4, 'bus', 900)], at, 'high').map((s) => s.name + s.level)).toEqual(['van1', 'saloon1', 'saloon2']);
  // The short cars go by their number, as they are drawn.
  expect(shapesFor([0, 1, 2, 3].map((id) => v(id, 'car', 10, 0)), at, 'high').map((s) => s.name).sort()).toEqual(['crossover', 'ev', 'hatch']);
});
it('knows where the shapes lie', () => { for (const name of Object.values(fleet).flat()) for (const level of [0, 1, 2]) expect(sizes[shapeFile({ name, level })], name).toBeGreaterThan(0); });
