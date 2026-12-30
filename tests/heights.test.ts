import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { EdgeKind, type Building } from '../src/contracts/tile';
import { openBlt } from '../src/map/blt';
import { trueHeight } from '../src/view/city/build/building';
import type { DistanceHead } from '../src/view/city/distance';

it('lifts a house the laser saw too low, and never the top of a tower by all its storeys once more', () => {
  const house = { base: 10, eaves: 12, ridge: 12, levels: 5, edges: Uint8Array.of(EdgeKind.Front, EdgeKind.Party) } as unknown as Building; expect(trueHeight(house).eaves).toBeCloseTo(10 + 5 * 3.02 + .9);
  const crown = { ...house, base: 162, eaves: 170, ridge: 170, levels: 42, edges: Uint8Array.of(EdgeKind.Front, EdgeKind.Upper) } as Building; expect(trueHeight(crown)).toBe(crown);
});
it('no nameless tower in the distance stands higher than the City has any', async () => { // one stood 290 m high beside St Paul's, seen from Waterloo Bridge
  const f = await openBlt<DistanceHead>(readFileSync('public/map/distance.blt')), p = f.floats('p'), t = f.ints('t'); for (const q of f.head.items) { if (q.id) continue; let y = 0; for (let i = q.first; i < q.first + q.count; i++) y = Math.max(y, p[t[i]! * 3 + 1]!); expect(y, q.tiles.join(' ')).toBeLessThan(260); }
});
