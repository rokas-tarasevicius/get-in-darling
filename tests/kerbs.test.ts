import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { GroundMat } from '../src/contracts/tile';
import { parseTile } from '../src/map/tiles';
import { buildGround } from '../src/view/city/build/ground';
import { LAYER } from '../src/view/city/kit/mats';

it('no paving slab covers a kerbstone, even where the pavement rises towards the road', async () => {
  const raw = readFileSync('public/map/tiles/-1_-6.blt'), t = await parseTile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer), { ground, index } = buildGround(t, 0, 0), g = ground.out(); let stones = 0, under = 0; const up = g.normal.reduce((a, b) => Math.max(a, b), 0) * .95;
  for (let v = 0; v < g.position.length / 3; v++) {
    if (g.aMat[v * 4] !== LAYER.kerb || g.normal[v * 4 + 1]! < up) continue; const [x, y, z] = [g.position[v * 3]!, g.position[v * 3 + 1]!, g.position[v * 3 + 2]!], q = index.at(x, z, y);
    if (!q || q.mat !== GroundMat.Paving) continue; stones++; if (y < q.y + .001) under++;
  }
  expect(stones).toBeGreaterThan(3000); expect(under / stones).toBeLessThan(.02);
});
