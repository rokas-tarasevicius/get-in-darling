import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { FrontFile } from '../../src/contracts/front';
import { loadTile } from '../../src/map';
import { fileSource } from '../../src/map/node';
import { extrasFor } from '../../src/view/city/extras';
import { byBuilding } from '../../src/view/city/build/houses';
import { piccadillyShops } from '../../src/view/city/build/piccadilly-shops';
import { TextPage } from '../../src/view/city/build/shop';
import { Geo } from '../../src/view/city/kit/geo';
import { sites } from '../../src/view/city/landmarks';
import type { Site } from '../../src/view/city/walls/kit';

test('Piccadilly Lights keeps its road spill and the shops when the GLB replaces the buildings', async () => {
  const { tiles } = sites.find(s => s.id === 'piccadilly-circus')!;
  for (const [name, ids] of Object.entries(tiles)) {
    const [i, j] = name.split('_').map(Number);
    const tile = await loadTile(fileSource(), i, j);
    const fronts = byBuilding(JSON.parse(readFileSync('public/map/fronts/' + name + '.json', 'utf8')) as FrontFile);
    const site: Site = {
      i, j, ox: i * 256, oz: j * 256, page: new TextPage(0), at: () => null, beside: () => 'public',
      pieces: [], props: [], lamps: [], firms: [], glows: [], lib: { byKind: {}, avg: [] },
    };
    piccadillyShops(site, [], fronts);
    expect(site.glows).toHaveLength(0);
    expect(site.pieces).toHaveLength(0);
    piccadillyShops(site, tile.buildings.filter(b => ids.includes(b.id)), fronts);
    if (ids.includes(153661809)) {
      expect(site.glows.length).toBeGreaterThan(40);
      const hasStatue = (ids: number[]) => extrasFor(i, j, () => null, ids).some(p => String(p.kind) === 'eros-lit');
      expect(hasStatue([])).toBe(true);
      expect(hasStatue(ids)).toBe(false);
    }
    expect(site.pieces.length).toBeGreaterThan(0);
    for (const lod of [2, 1, 0] as const) {
      const mesh = new Geo(4096);
      for (const p of site.pieces) p.draw(mesh, lod);
      expect(mesh.nv).toBeGreaterThan(0);
      expect(mesh.out().position.every(Number.isFinite)).toBe(true);
    }
    expect(site.page.jobs.length).toBeGreaterThan(0);
  }
});
