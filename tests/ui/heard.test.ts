import { expect, it } from 'vitest';
import type { SimWorld } from '../../src/contracts';
import { Heard, sideOf } from '../../src/ui/heard';

const cab = { x: 0, z: 0, heading: 0 }; // facing north, and south is +z
it('says where a sound comes from as the driver sits', () => {
  expect([sideOf(cab, { x: 0, z: -9 }), sideOf(cab, { x: 1, z: 9 }), sideOf(cab, { x: 9, z: 2 }), sideOf(cab, { x: -9, z: 2 })]).toEqual(['ahead', 'behind you', 'on your right', 'on your left']);
  expect(sideOf({ ...cab, heading: Math.PI / 2 }, { x: 9, z: 0 })).toBe('ahead');
});
it('writes down a siren once as it comes up, and only horns that mean us', () => {
  const said: string[] = [], world = { cab, time: 0, vehicles: [{ id: 1, x: 0, z: 400, siren: true }, { id: 2, x: 0, z: 5, siren: false }] } as unknown as { -readonly [K in keyof SimWorld]: SimWorld[K] }, h = new Heard(world, (t) => said.push(t));
  h.listen(); expect(said).toEqual([]); (world.vehicles[0] as { z: number }).z = 60; h.listen(); h.listen(); expect(said).toEqual(['siren behind you']); world.time = 30; h.listen(); expect(said).toHaveLength(2);
  const horn = (why: 'warning' | 'hurry' | 'anger' | 'thanks', z: number): void => h.horn({ vehicle: 2, x: 0, z, seconds: 1, why }); horn('thanks', 5); horn('warning', 5); horn('anger', 60); expect(said).toHaveLength(2); horn('hurry', 6); horn('anger', 6); expect(said.slice(2)).toEqual(['horn behind you']); world.time = 60; horn('anger', -6); expect(said.at(-1)).toBe('horn ahead');
});
