import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { loadSimMap } from '../../src/map';

it('lets the cab off a bridge where nobody built a wall, and keeps it on the bridge', async () => {
  const map = await loadSimMap(async (p) => { const b = readFileSync('public/map/' + p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; }), walls = (x: number, z: number, r: number): number => map.solidsNear(x, z, r).filter((s) => s.kind === 'wall').length;
  expect(walls(338, 334, 8)).toBe(0); expect(walls(-2926, 2741, 8)).toBe(0); // the west end of Westminster Bridge, the south end of Battersea Bridge
  expect(walls(478, 350, 8)).toBeGreaterThan(0); expect(walls(125, 1801, 9)).toBeGreaterThan(0); // out over the water
});
