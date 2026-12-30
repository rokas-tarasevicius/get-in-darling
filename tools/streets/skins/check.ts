/** The pages against the agreement (`src/contracts/skins.ts`): the game's own key, the exact layout of the files, no picture over another. Part of `npm run check`. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import type { FrontFile } from '../../../src/contracts/front';
import { SKIN_PAGE, skinKey, type SkinFile, type SkinIndex } from '../../../src/contracts/skins';

const dir = process.argv[2] ?? 'public/textures/skins', json = <T>(p: string): T => JSON.parse(readFileSync(p, 'utf8')) as T;
const index = json<SkinIndex>(`${dir}/index.json`), used = new Set(['index.json']); let fronts = 0, stale = 0, pages = 0;
assert.equal(index.v, 1); assert.equal(new Set(index.tiles).size, index.tiles.length);
for (const tile of index.tiles) {
  const file = json<SkinFile>(`${dir}/${tile}.json`), at = `public/map/fronts/${tile}.json`, map = existsSync(at) ? json<FrontFile>(at).fronts : []; used.add(`${tile}.json`);
  assert.equal(file.tile, tile); assert.equal(file.v, 1); assert(file.by.length && file.by.every(Boolean), `${tile}: nobody is thanked`);
  for (const page of file.pages) for (const [name, n] of [[page.file, SKIN_PAGE], [page.half, SKIN_PAGE / 2]] as const) {
    assert(!name.includes('/')); used.add(name); const p = readFileSync(`${dir}/${name}`);
    assert.equal(p.toString('hex', 0, 12), 'ab4b5458203230bb0d0a1a0a', `${name} is no KTX2`); assert.equal(p.readUInt32LE(20), n); assert.equal(p.readUInt32LE(24), n); const levels = p.readUInt32LE(40); /* the sharp page has its sharpest level alone; older ones brought the softer ones along, like the halves */ assert(levels === 1 + Math.log2(n / 64) || (levels === 1 && n === SKIN_PAGE), `${name} has ${levels} levels`); assert.equal(p[p.readUInt32LE(48) + 14], 2);
  }
  const lie: SkinFile['fronts'][number]['patches'][] = file.pages.map(() => []), seen = new Set<string>(); pages += file.pages.length;
  for (const f of file.fronts) {
    const id = `${f.building}/${f.edge}`, front = map.find((a) => a.building === f.building && a.edges[0] === f.edge); assert(!seen.has(id), `${tile} ${id} twice`); seen.add(id); fronts++;
    // Measured again since it was baked: the game leaves such a skin off by itself, and the baker takes it out next time. That must not stop a surveyor.
    if (!front || skinKey(front) !== f.of) { stale++; continue; }
    assert(f.patches.length && f.real > 0 && f.real <= 1, `${tile} ${id}`);
    for (const p of f.patches) {
      assert(file.pages[p.page], `${tile} ${id}: no page ${p.page}`); assert(p.real > 0 && p.real <= 1);
      assert(p.x0 >= 0 && p.x0 < p.x1 && p.x1 <= front.length + 1e-3 && p.y0 >= 0 && p.y0 < p.y1, `${tile} ${id}: outside its front`);
      assert(p.u >= 8 && p.v >= 8 && p.u + p.w + 8 <= SKIN_PAGE && p.v + p.h + 8 <= SKIN_PAGE, `${tile} ${id}: over the edge of its page`);
      const wide = p.w / (p.x1 - p.x0), high = p.h / (p.y1 - p.y0); /* a strip ten pixels high cannot be more exact than its last pixel */ assert(Math.abs(wide / high - 1) < .06 || Math.abs(p.h - wide * (p.y1 - p.y0)) < 1.5, `${tile} ${id}: ${wide.toFixed(1)} pixels a metre along, ${high.toFixed(1)} up`);
      for (const q of lie[p.page]!) assert(p.u + p.w + 16 <= q.u || q.u + q.w + 16 <= p.u || p.v + p.h + 16 <= q.v || q.v + q.h + 16 <= p.v, `${tile} ${id} lies over another`);
      lie[p.page]!.push(p);
    }
  }
}
const loose = readdirSync(dir).filter((f) => !used.has(f)); assert(!loose.length, `belong to nobody: ${loose.slice(0, 5).join(', ')}`);
console.log(`${fronts} fronts on ${pages} pages in ${index.tiles.length} tiles${stale ? `, ${stale} measured again since` : ''}`);
