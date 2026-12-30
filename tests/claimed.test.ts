import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { CardFile } from '../src/contracts/card';
import { torn } from '../tools/buildings/claimed';

it('no building loses its walls because a landmark model stands in for one piece of it', () => { // the Savoy, Lambeth Palace and the block under the BT Tower were holes in the ground
  const all = readdirSync('public/map/cards').filter((f) => /^-?\d+_-?\d+\.json$/.test(f)).flatMap((f) => (JSON.parse(readFileSync(`public/map/cards/${f}`, 'utf8')) as CardFile).cards);
  expect(all.length).toBeGreaterThan(4000); expect(all.map(torn).filter(Boolean)).toEqual([]);
});
