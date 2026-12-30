import { expect, it } from 'vitest';
import type { Front, House } from '../src/contracts/front';
import type { Building } from '../src/contracts/tile';
import { houses } from '../src/view/city/build/houses';

const house = (x0: number, x1: number): House => ({ x0, x1, top: 12, wall: { material: 'stock-brick', colour: '#8d7754' }, ground: { top: 3.5, shops: [], openings: [] }, storeys: [] }) as unknown as House;

it('stands every measured house of a terrace on its own piece of a hill', () => {
  // Counter-clockwise from above, the street front along the south. It climbs from 10 to 13 m; behind it the ground is at 10.
  const ring = Float32Array.of(0, 0, 0, 10, 30, 10, 30, 0), foot = Float32Array.of(10, 10, 13, 10);
  const b = { id: 7, rings: [ring], edges: Uint8Array.of(1, 0, 1, 2), base: 10, foot, eaves: 22, ridge: 22, roof: 'flat', levels: 4, style: 'georgian-brick', seed: 1, shops: [], hero: '' } as Building;
  const f = { building: 7, edges: [1], length: 30, houses: [house(0, 15), house(15, 30)], seen: '2026-06', sure: .9 } as unknown as Front, row = houses(b, [f]).map((p) => p.b).sort((p, q) => p.base - q.base);
  expect(row.length).toBe(2); expect(row[0].base).toBeCloseTo(10, 1); expect(row[0].down).toBeUndefined();
  expect(row[1].base).toBeCloseTo(11.5, 1); expect(row[1].down).toBeCloseTo(1.5, 1); expect(row[1].eaves - row[1].base).toBeCloseTo(12, 5);
  expect(houses({ ...b, foot: undefined }, [f]).every((p) => p.b.base === 10)).toBe(true);
});
