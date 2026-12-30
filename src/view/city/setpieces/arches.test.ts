import { expect, it } from 'vitest';
import { loadTile } from '../../../map';
import { fileSource } from '../../../map/node';
import { underArches } from './arches';

it('leaves the sky between the bridge towers clear for the modelled walkways', async () => {
  const src = fileSource();
  for (const j of [-2, -1]) {
    const tile = await loadTile(src, 14, j);
    const others = tile.buildings.filter(b => b.rings[0].every((v,i) => i%2 || v > 3750));
    underArches(tile);
    for (const b of others) expect(tile.buildings).toContain(b);
    for (const b of tile.buildings) {
      if (b.base < 35) continue;
      const ring = b.rings[0];
      for (let i=0;i<ring.length;i+=2) {
        const j=(i+2)%ring.length;
        // The long edges of either elevated passage cross the centre of the river.
        const x=(ring[i]+ring[j])/2, z=(ring[i+1]+ring[j+1])/2;
        expect(Math.hypot(x-3673,z+265),String(b.id)).toBeGreaterThan(15);
      }
    }
  }
});

it('keeps the adjoining palace roofs below the clock dial', async () => {
  const tile = underArches(await loadTile(fileSource(),1,1))!;
  for (const b of tile.buildings) {
    if (b.ridge < 55) continue;
    const r=b.rings[0];
    for (let i=0;i<r.length;i+=2) {
      expect(Math.hypot(r[i]-271.8,r[i+1]-359.1),String(b.id)).toBeGreaterThan(12);
    }
  }
});
