import { beforeAll, describe, expect, it } from 'vitest';
import { openBlt } from '../../src/map/blt';
import type { SimHead } from '../../src/map/head';
import { fileSource } from '../../src/map/node';
import { MOST, Solids } from '../../src/map/solids';

let solids: Solids;
beforeAll(async () => { const file = await fileSource()('sim.blt'); solids = new Solids(await openBlt<SimHead>(file as never), () => 0); });

describe('what you can hit', () => {
  it('forgets the outlines of streets nobody has been near for a while, and makes the same ones again', () => {
    const look = (): unknown => solids.near(-383, -953, 60).map((s) => ({ ...s, ring: [...s.ring] })), before = look(); expect((before as unknown[]).length).toBeGreaterThan(20);
    let most = 0; for (let lap = 0; lap < 2; lap++) for (let x = -3000; x < 3500; x += 100) for (let z = -2500; z < 2000; z += 100) { solids.near(x, z, 75); most = Math.max(most, solids.kept); }
    expect(solids.count).toBeGreaterThan(MOST * 4); expect(most).toBeLessThan(MOST * 2.6); expect(look()).toEqual(before);
  });
});
