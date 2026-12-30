import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { CardFile } from '../src/contracts/card';
import type { TileData } from '../src/contracts/tile';
import { loadTile } from '../src/map';
import { fileSource } from '../src/map/node';
import { applyCards } from '../src/view/city/build/card';
import { GroundIndex } from '../src/view/city/build/ground';
import { plots } from '../src/view/city/build/plots';
import { Geo } from '../src/view/city/kit/geo';

const stand = async (i: number, j: number): Promise<TileData> => { const t = await loadTile(fileSource(), i, j), p = `public/map/cards/${i}_${j}.json`; return { ...applyCards(t, existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as CardFile) : null), plots: t.buildings }; };
const within = (r: ArrayLike<number>, x: number, z: number): boolean => { let on = false; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) if (r[i + 1]! > z !== r[k + 1]! > z && x < ((r[k]! - r[i]!) * (z - r[i + 1]!)) / (r[k + 1]! - r[i + 1]!) + r[i]!) on = !on; return on; };

it('there is ground wherever a card has made a house smaller or taken it away, as high as the pavement beside it', async () => {
  for (const [i, j] of [[12, -8], [-2, -3]] as const) {
    const t = await stand(i, j), at = new GroundIndex(t.ground), g = new Geo(1024), n = plots(g, t, at, i * 256, j * 256); expect(n).toBeGreaterThan(50); expect(n).toBeLessThan(t.ground.index.length / 9);
    const { position: p, index: I } = g.out(), floor = new GroundIndex({ position: p, index: I }), low = Math.min(...t.plots!.map((b) => b.base)) - 1; let bare = 0;
    for (let x = i * 256 + 1; x < i * 256 + 256; x += 3) for (let z = j * 256 + 1; z < j * 256 + 256; z += 3) {
      const plot = t.plots!.find((b) => within(b.rings[0]!, x, z) && !b.rings.slice(1).some((r) => within(r, x, z))); if (!plot || at.at(x, z) || t.buildings.some((b) => within(b.rings[0]!, x, z))) continue;
      bare++; const y = floor.at(x - i * 256, z - j * 256); expect(y, `${x},${z}`).not.toBeNull(); expect(y!.y).toBeGreaterThan(low); expect(y!.y).toBeLessThan(plot.base + 4);
    }
    expect(bare).toBeGreaterThan(5);
  }
});
