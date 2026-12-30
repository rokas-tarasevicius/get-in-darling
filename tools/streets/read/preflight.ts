/** Diagnose every wall before the renderer tests. A bad window must not block an entire street. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Front, FrontFile } from '../../../src/contracts/front';
import { parseTile } from '../../../src/map/tiles';
import { buildBuilding } from '../../../src/view/city/build/building';
import { byBuilding, houses } from '../../../src/view/city/build/houses';
import { TextPage } from '../../../src/view/city/build/shop';
import { Geo } from '../../../src/view/city/kit/geo';
import { faults } from '../hand/faults';

const folder = process.argv[2], hand = new Set<string>(JSON.parse(readFileSync(0, 'utf8')));
const failures: Record<string, string> = {};
for (const name of readdirSync(folder).filter((f) => /^-?\d+_-?\d+\.json$/.test(f))) {
  const file = JSON.parse(readFileSync(join(folder, name), 'utf8')) as FrontFile;
  const key = (f: Front): string => `${file.tile}/${f.building}_${f.edges[0]}`;
  const raw = readFileSync(`public/map/tiles/${file.tile}.blt`);
  const tile = await parseTile(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
  for (const wall of file.fronts) {
    const wrong = faults(wall, tile);
    if (wrong.length) failures[key(wall)] = wrong[0].includes(' m on the map') ? 'length mismatch' : 'check survey geometry';
  }
  const fronts = byBuilding({ ...file, fronts: file.fronts.filter((f) => !failures[key(f)]) });
  const page = new TextPage(0);
  for (const [id, walls] of fronts) {
    const building = tile.buildings.find((b) => b.id === id);
    const check = (group: Front[]): string | null => {
      if (!building || !houses(building, group).length) return 'check house boundaries';
      fronts.set(id, group);
      const length = Math.max(6, group.reduce((sum, wall) => sum + wall.length, 0));
      for (const level of [0, 1, 2] as const) {
        const g = new Geo(8192);
        buildBuilding(g, level, building, { ox: tile.i * 256, oz: tile.j * 256, page, glows: [],
            lib: { byKind: {}, avg: [[.3, .2, .1]] }, slot: 1, fronts });
        const rate = g.ni / 3 / length;
        if (rate > [2600, 520, 170][level]) return `mesh budget at level ${level} (${Math.ceil(rate)} triangles per metre)`;
      }
      return null;
    };
    const problem = check(walls);
    if (!problem) continue;
    const drawn = walls.filter((f) => hand.has(key(f)));
    // The cost of the other faces of a building can change when an automatic reading is removed.
    const keepDrawings = drawn.length > 0 && drawn.length < walls.length && !check(drawn);
    for (const f of walls) if (!keepDrawings || !hand.has(key(f))) failures[key(f)] = problem;
  }
}
console.log(JSON.stringify(failures));
