/** The pages of the real road against the agreement (`src/contracts/floor.ts`): layout of the files, places on the grid, nothing twice, nothing left over. Part of `npm run check`. */
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { FLOOR_BLOCK, FLOOR_GUTTER, FLOOR_PAGE, FLOOR_TRUST, type FloorFile, type FloorIndex } from '../../../src/contracts/floor';

const LIMIT = 100_000_000, TILE = 256, dir = process.argv[2] ?? 'public/textures/floor', json = <T>(p: string): T => JSON.parse(readFileSync(p, 'utf8')) as T;
const index = json<FloorIndex>(`${dir}/index.json`), used = new Set(['index.json']); let blocks = 0, pages = 0;
assert.equal(index.v, 1); assert.equal(new Set(index.tiles).size, index.tiles.length);
for (const tile of index.tiles) {
  const file = json<FloorFile>(`${dir}/${tile}.json`), [i, j] = tile.split('_').map(Number) as [number, number]; used.add(`${tile}.json`).add(file.trust);
  assert.equal(file.v, 1); assert.equal(file.tile, tile); assert(file.by.length && file.by.every(Boolean), `${tile}: nobody is thanked`); assert(file.seen.length && file.blocks.length, `${tile} is empty`);
  for (const page of file.pages) for (const [name, n] of [[page.file, FLOOR_PAGE], [page.half, FLOOR_PAGE / 2]] as const) {
    assert(!name.includes('/') && !used.has(name), `${name} twice`); used.add(name); const p = readFileSync(`${dir}/${name}`);
    assert.equal(p.toString('hex', 0, 12), 'ab4b5458203230bb0d0a1a0a', `${name} is no KTX2`); assert.equal(p.readUInt32LE(20), n); assert.equal(p.readUInt32LE(24), n);
    assert.equal(p.readUInt32LE(40), 1 + Math.log2(n / 64), `${name}: mipmaps`); assert.equal(p.readUInt32LE(44), 1, `${name}: not ETC1S`); assert.equal(p[p.readUInt32LE(48) + 14], 2, `${name}: not sRGB`);
  }
  const t = readFileSync(`${dir}/${file.trust}`); assert.equal(t.toString('latin1', 0, 4) + t.toString('latin1', 8, 16), 'RIFFWEBPVP8L', `${file.trust}: not a lossless WebP`);
  assert.equal((t.readUInt32LE(21) & 0x3fff) + 1, FLOOR_TRUST); assert.equal(((t.readUInt32LE(21) >> 14) & 0x3fff) + 1, FLOOR_TRUST);
  const at = new Set<string>(), on = new Set<string>(), places = [FLOOR_GUTTER, FLOOR_PAGE / 2 + FLOOR_GUTTER]; pages += file.pages.length;
  for (const b of file.blocks) {
    assert(b.x % FLOOR_BLOCK === 0 && b.z % FLOOR_BLOCK === 0 && Math.floor(b.x / TILE) === i && Math.floor(b.z / TILE) === j, `${tile}: block ${b.x},${b.z} is not on its grid`);
    assert(file.pages[b.page] && places.includes(b.u) && places.includes(b.v), `${tile}: block ${b.x},${b.z} is nowhere on a page`); assert(b.real > 0 && b.real <= 1);
    const a = `${b.x},${b.z}`, o = `${b.page}/${b.u},${b.v}`; assert(!at.has(a) && !on.has(o), `${tile}: ${a} or its place twice`); at.add(a); on.add(o); blocks++;
  }
  assert.equal(new Set(file.blocks.map((b) => b.page)).size, file.pages.length, `${tile}: a page with nothing on it`);
}
const all = readdirSync(dir), loose = all.filter((f) => !used.has(f)); assert(!loose.length, `belong to nobody: ${loose.slice(0, 5).join(', ')}`);
const size = all.reduce((n, f) => n + readFileSync(`${dir}/${f}`).length, 0); assert(size <= LIMIT, `${(size / 1e6).toFixed(0)} MB of road is more than ${LIMIT / 1e6}`);
console.log(`${blocks} blocks on ${pages} pages in ${index.tiles.length} tiles, ${(size / 1e6).toFixed(1)} MB`);
