/** What the baker of the road needs of the map: ground triangles, kerbs, markings and road heights of each tile, as plain numbers.   node tools/run.mjs tools/streets/floor/map.ts <folder> [tile …] */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { loadSimMap, parseTile } from '../../../src/map';
import { fileSource } from '../../../src/map/node';

const [dir, ...only] = process.argv.slice(2), map = await loadSimMap(fileSource('public/map')), tiles = only.length ? only : readdirSync('public/map/tiles').map((f) => f.replace('.blt', ''));
mkdirSync(dir!, { recursive: true });
for (const tile of tiles) {
  const t = await parseTile(readFileSync(`public/map/tiles/${tile}.blt`)), [i, j] = tile.split('_').map(Number) as [number, number], g = t.ground;
  const height = new Float32Array(257 * 257); for (let r = 0; r < 257; r++) for (let c = 0; c < 257; c++) height[r * 257 + c] = map.terrain(i * 256 + c, j * 256 + r);
  const parts = [Buffer.from(g.position.buffer, g.position.byteOffset, g.position.byteLength), Buffer.from(g.index.buffer, g.index.byteOffset, g.index.byteLength), Buffer.from(g.mat!.buffer, g.mat!.byteOffset, g.mat!.byteLength), Buffer.from(height.buffer)];
  const line = (p: Float32Array): number[] => Array.from(p, (v) => Math.round(v * 100) / 100);
  writeFileSync(`${dir}/${tile}.bin`, Buffer.concat(parts)); writeFileSync(`${dir}/${tile}.json`, JSON.stringify({ corners: g.position.length / 3, faces: g.index.length / 3, kerbs: t.kerbs.map(line), marks: t.marks.map((m) => ({ ...m, pts: line(m.pts) })) }));
}
if (!only.length) writeFileSync(`${dir}/roads.json`, JSON.stringify(map.graph.edges.map((e) => ({ id: e.id, name: map.graph.names[e.name], cls: e.cls, width: e.width, layer: e.layer, bridge: e.bridge, tunnel: e.tunnel, lanes: e.lanesFwd + e.lanesBack, pts: Array.from(e.pts, (v) => Math.round(v * 100) / 100) }))));
console.log(`${tiles.length} tiles`);
