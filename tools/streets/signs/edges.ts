/** Run with tools/run.mjs. Keep the building id, tile, edge and metre offsets intact for the Front reader. */
import { readFileSync, writeFileSync } from 'node:fs';
import { parseTile } from '../../../src/map';
import { EdgeKind } from '../../../src/contracts/tile';

const out = process.argv[2];
const { tiles } = JSON.parse(readFileSync('public/map/manifest.json', 'utf8'));
const edges = [];
for (const { i, j } of tiles) {
  const tile = i + '_' + j;
  const bytes = readFileSync('public/map/tiles/' + tile + '.blt');
  const { buildings } = await parseTile(Uint8Array.from(bytes).buffer);
  for (const b of buildings) {
    const r = b.rings[0];
    for (let edge = 0; edge < b.edges.length; edge++) {
      if (b.edges[edge] !== EdgeKind.Front) continue;
      const point = (k: number) => [r[2 * k % r.length], r[(2 * k + 1) % r.length]];
      const a = point(edge), end = point(edge + 1);
      if (Math.hypot(a[0] - end[0], a[1] - end[1]) < 1.2) continue;
      const shops = b.shops.filter(s => s.edge === edge).map(s => ({
        x0: +s.from.toFixed(2), x1: +s.to.toFixed(2), name: s.name, kind: s.kind,
      }));
      edges.push({ tile, building: b.id, edge, a, b: end, shops });
    }
  }
}
writeFileSync(out, JSON.stringify(edges));
console.log(edges.length, 'street edges');
