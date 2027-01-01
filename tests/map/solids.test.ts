import { beforeAll, describe, expect, it } from 'vitest';
import { CORE, loadSimMap, measureMap, type Pieces } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { MOST, Solids } from '../../src/map/solids';

let solids: Solids;
beforeAll(async () => { const { head } = await measureMap(await fileSource()(CORE)); solids = new Solids(head.counts, (await loadSimMap(fileSource())).arrived as Pieces, () => 0); });

describe('what you can hit', () => {
  it('forgets the outlines of streets nobody has been near for a while, and makes the same ones again', () => {
    const look = (): unknown => solids.near(-383, -953, 60).map((s) => ({ ...s, ring: [...s.ring] })), before = look(); expect((before as unknown[]).length).toBeGreaterThan(20);
    let most = 0; for (let lap = 0; lap < 2; lap++) for (let x = -3000; x < 3500; x += 100) for (let z = -2500; z < 2000; z += 100) { solids.near(x, z, 75); most = Math.max(most, solids.kept); }
    expect(solids.count).toBeGreaterThan(MOST * 4); expect(most).toBeLessThan(MOST * 2.6); expect(look()).toEqual(before);
  });
});
